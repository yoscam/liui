#!/usr/bin/env node
// Scripted M6 generation runner for LM Studio's OpenAI-compatible endpoint.
//
// - Assembles prompts exactly per docs/benchmark-prompts.md (shared + track instruction + task prompt).
// - One fresh single-user-message request per generation: no system prompt, no shared context.
// - Streams the response over node:http (no header/body timeouts for slow reasoning models).
// - Saves the exact final answer, the reasoning text separately, provider-reported usage and wall-clock timing.
// - Resumable: finished generations (raw/<id>.json) are skipped. Rebuilds <runDir>/attempts.jsonl.
//
// This is NOT the manual-chat method described in docs/qwen4-benchmark-runbook.md. Record that difference in
// run-metadata.json (sessionContext.client) and do not mix scripted and manual attempts in one baseline group.
//
// Usage (from the repository root):
//   $env:LM_API_TOKEN="..."   # LM Studio > Developer > Server Settings > Manage Tokens
//   node packages/benchmark/tools/lmstudio-generate.mjs --run-dir benchmark-runs/<experiment> [options]
//
// Options:
//   --run-dir <dir>        required; holds run-metadata.json, receives raw/ and attempts.jsonl
//   --metadata <file>      override the run-metadata.json path
//   --reps <n>             repetitions (default 3)
//   --task <ids> --track <html,react,liui> --rep <n,...>   filters (comma lists)
//   --limit <n>            stop after n new generations
//   --timeout-min <n>      per-generation hard timeout (default 90)
//   --model-label <text>   model label written to each record (default "<model.id>@<quantization>")
//   --liui-prompt <v>      LIUI prompt version: m6-liui-v1 (default, frozen baseline) or m7-liui-v2 (docs/benchmark-prompts-liui-v2.md)
//   --tasks-dir <dir>      task JSON directory (default packages/benchmark/tasks)
//   --dry-run              print the plan and the first assembled prompt; call nothing
//   --build-only           only rebuild attempts.jsonl from saved raw records
//   --no-reasoning-effort  do not send reasoning_effort
//
// Required run-metadata.json fields: experimentId, model.{id,quantization}, provider.{version,runtime,runtimeVersion},
// hardware.{gpu,gpuOffloadLayers,cpuThreadPoolSize,systemRamGB}, context.configuredContextTokens,
// sampling.{temperature,topP,topK}. Optional: reasoning.reasoningEffort.

import http from "node:http";
import {createHash} from "node:crypto";
import {existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from "node:fs";
import {join, resolve} from "node:path";

const repo = resolve(import.meta.dirname, "../../..");
const args = process.argv.slice(2);
const flag = n => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const list = n => (opt(n) ? opt(n).split(",") : null);
const fail = m => { console.error(m); process.exit(2); };

const runDirArg = opt("--run-dir");
if (!runDirArg) fail("Missing --run-dir <dir> (see the usage header of this file).");
const outDir = resolve(repo, runDirArg);
const metaPath = resolve(repo, opt("--metadata", join(runDirArg, "run-metadata.json")));
const reps = Number(opt("--reps", "3"));
const limit = Number(opt("--limit", "0")) || Infinity;
const timeoutMs = Number(opt("--timeout-min", "90")) * 60_000;
const baseUrl = new URL(process.env.LM_BASE_URL ?? "http://localhost:1234");
const token = process.env.LM_API_TOKEN;
const tracks = ["html", "react", "liui"];
const rawDir = join(outDir, "raw");
const attemptsFile = join(outDir, "attempts.jsonl");

if (!existsSync(metaPath)) fail("Cannot read run metadata: " + metaPath);
const meta = JSON.parse(readFileSync(metaPath, "utf8"));
for (const [path, v] of [["experimentId", meta.experimentId], ["model.id", meta.model?.id], ["model.quantization", meta.model?.quantization], ["sampling", meta.sampling], ["context.configuredContextTokens", meta.context?.configuredContextTokens]])
  if (v === undefined) fail("run-metadata.json is missing " + path);
for (const k of ["temperature", "topP", "topK"]) if (typeof meta.sampling[k] !== "number") fail(`sampling.${k} must be a number in run-metadata.json (found ${JSON.stringify(meta.sampling[k])}); fill in the metadata template first.`);
const MODEL_API_ID = meta.model.id;
const MODEL_LABEL = opt("--model-label", `${meta.model.id}@${meta.model.quantization}`);
const sampling = meta.sampling;
const reasoningEffort = meta.reasoning?.reasoningEffort ? String(meta.reasoning.reasoningEffort).toLowerCase() : null;

// ---- prompt pack ---------------------------------------------------------
const promptDoc = readFileSync(join(repo, "docs/benchmark-prompts.md"), "utf8");
const block = heading => {
  const start = promptDoc.indexOf(heading);
  if (start < 0) throw new Error("Missing heading in prompt pack: " + heading);
  const m = /```text\r?\n([\s\S]*?)\r?\n```/.exec(promptDoc.slice(start));
  if (!m) throw new Error("Missing text block after: " + heading);
  return m[1];
};
const shared = block("## Shared instruction");
const trackInstruction = {html: block("## HTML track instruction"), react: block("## React track instruction"), liui: block("## LIUI track instruction")};
const promptVersion = {html: "m6-html-v1", react: "m6-react-v1", liui: "m6-liui-v1"};
let promptPackSha256 = createHash("sha256").update(promptDoc).digest("hex");
// Optional LIUI prompt variant. The baseline pack and its hash stay untouched unless a variant is requested.
const liuiPrompt = opt("--liui-prompt", "m6-liui-v1");
if (liuiPrompt === "m7-liui-v2") {
  const variantDoc = readFileSync(join(repo, "docs/benchmark-prompts-liui-v2.md"), "utf8");
  const m = /```text\r?\n([\s\S]*?)\r?\n```/.exec(variantDoc.slice(variantDoc.indexOf("## LIUI track instruction (`m7-liui-v2`)")));
  if (!m) fail("Missing LIUI instruction block in docs/benchmark-prompts-liui-v2.md");
  trackInstruction.liui = m[1]; promptVersion.liui = liuiPrompt;
  promptPackSha256 += " liui-variant " + liuiPrompt + " sha256 " + createHash("sha256").update(variantDoc).digest("hex");
} else if (liuiPrompt !== "m6-liui-v1") fail("Unknown --liui-prompt " + liuiPrompt + " (use m6-liui-v1 or m7-liui-v2)");
const assemble = (track, task) => [shared, trackInstruction[track], task.prompt].join("\n\n");

// ---- tasks & plan --------------------------------------------------------
const tasksDir = resolve(repo, opt("--tasks-dir", "packages/benchmark/tasks"));
const tasks = readdirSync(tasksDir).filter(f => f.endsWith(".json")).sort().map(f => JSON.parse(readFileSync(join(tasksDir, f), "utf8")));
const plan = [];
for (let rep = 1; rep <= reps; rep++) {
  tasks.forEach((task, ti) => {
    const shift = (rep - 1 + ti) % tracks.length; // rotate track order across tasks and repetitions
    const order = [...tracks.slice(shift), ...tracks.slice(0, shift)];
    for (const track of order) plan.push({task, track, rep, id: `${task.id}__${track}__r${rep}`});
  });
}
const fTask = list("--task"), fTrack = list("--track"), fRep = list("--rep");
const selected = plan.filter(p => (!fTask || fTask.includes(p.task.id)) && (!fTrack || fTrack.includes(p.track)) && (!fRep || fRep.includes(String(p.rep))));

// ---- HTTP (node:http: no default header/body timeouts; SSE parsing) -------
function chat(body, hardTimeoutMs) {
  return new Promise((resolvePromise, reject) => {
    const started = Date.now();
    let ttftMs = null, content = "", reasoning = "", usage = null, finish = null, buf = "", status = 0, errBody = "";
    const req = http.request({
      host: baseUrl.hostname, port: baseUrl.port || 80, path: "/v1/chat/completions", method: "POST",
      headers: {"Content-Type": "application/json", Accept: "text/event-stream", ...(token ? {Authorization: "Bearer " + token} : {})},
    }, res => {
      status = res.statusCode ?? 0;
      res.setEncoding("utf8");
      res.on("data", chunk => {
        if (status !== 200) { errBody += chunk; return; }
        buf += chunk;
        let idx;
        while ((idx = buf.indexOf("\n\n")) >= 0) {
          const evt = buf.slice(0, idx); buf = buf.slice(idx + 2);
          for (const line of evt.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (!data || data === "[DONE]") continue;
            let j; try { j = JSON.parse(data); } catch { continue; }
            if (j.error) { reject(new Error("API stream error: " + JSON.stringify(j.error))); req.destroy(); return; }
            if (j.usage) usage = j.usage;
            const ch = j.choices?.[0];
            if (!ch) continue;
            const d = ch.delta ?? {};
            const c = d.content ?? "", r = d.reasoning_content ?? d.reasoning ?? "";
            if ((c || r) && ttftMs === null) ttftMs = Date.now() - started;
            content += c; reasoning += r;
            if (ch.finish_reason) finish = ch.finish_reason;
          }
        }
      });
      res.on("end", () => {
        clearTimeout(timer);
        if (status !== 200) return reject(new Error(`HTTP ${status}: ${errBody.slice(0, 500)}`));
        resolvePromise({content, reasoning, usage, finish, ttftMs, durationMs: Date.now() - started});
      });
      res.on("error", e => { clearTimeout(timer); reject(e); });
    });
    const timer = setTimeout(() => req.destroy(new Error("Hard timeout after " + hardTimeoutMs + " ms")), hardTimeoutMs);
    req.on("error", e => { clearTimeout(timer); reject(e); });
    req.write(JSON.stringify(body));
    req.end();
  });
}

// ---- build JSONL ---------------------------------------------------------
function buildJsonl() {
  if (!existsSync(rawDir)) return 0;
  const records = readdirSync(rawDir).filter(f => f.endsWith(".json") && !f.endsWith(".error.json"))
    .map(f => JSON.parse(readFileSync(join(rawDir, f), "utf8")).record)
    .sort((a, b) => a.runId.localeCompare(b.runId) || a.attempt - b.attempt);
  writeFileSync(attemptsFile, records.map(r => JSON.stringify(r)).join("\n") + (records.length ? "\n" : ""));
  return records.length;
}

// ---- main ----------------------------------------------------------------
if (flag("--build-only")) { console.log(`Built ${attemptsFile} with ${buildJsonl()} records.`); process.exit(0); }

console.log(`Plan: ${selected.length}/${plan.length} generations selected (${tasks.length} tasks x ${tracks.length} tracks x ${reps} reps). Model: ${MODEL_API_ID}`);
console.log(`Prompt pack sha256: ${promptPackSha256}`);
if (flag("--dry-run")) {
  selected.forEach((p, i) => console.log(String(i + 1).padStart(2), p.id));
  const p = selected[0]; if (p) console.log("\n--- first assembled prompt (" + p.id + ") ---\n" + assemble(p.track, p.task));
  process.exit(0);
}
// Single-instance guard: LM Studio serves one prediction at a time, so two generators queue behind each other
// and corrupt timings (and duplicate work). Refuse to start if another live generator owns this run dir.
const lockFile = join(outDir, ".generate.lock");
if (existsSync(lockFile)) {
  let owner = null; try { owner = JSON.parse(readFileSync(lockFile, "utf8")); } catch { /* unreadable lock: treat as stale */ }
  if (owner?.pid) {
    let alive = true;
    try { process.kill(owner.pid, 0); } catch (e) { alive = e.code === "EPERM"; }
    if (alive) fail(`Another generator (pid ${owner.pid}, started ${owner.started}) is already running for ${outDir}.\nDo not run two at once. If that process is gone, delete ${lockFile} and retry.`);
  }
}
mkdirSync(outDir, {recursive: true});
writeFileSync(lockFile, JSON.stringify({pid: process.pid, started: new Date().toISOString()}));
process.on("exit", () => rmSync(lockFile, {force: true}));
if (!token) fail("Set LM_API_TOKEN (LM Studio > Developer > Server Settings > Manage Tokens).");

mkdirSync(rawDir, {recursive: true});
let done = 0, failed = 0;
process.on("SIGINT", () => { // finished generations are already on disk; rebuild the JSONL before exiting
  console.log(`\nInterrupted. Built ${attemptsFile} with ${buildJsonl()} records. Re-run to resume.`);
  process.exit(130);
});
for (const p of selected) {
  const file = join(rawDir, p.id + ".json");
  if (existsSync(file)) { console.log("skip (exists)", p.id); continue; }
  if (done >= limit) break;
  const request = {
    model: MODEL_API_ID, stream: true, stream_options: {include_usage: true},
    messages: [{role: "user", content: assemble(p.track, p.task)}],
    temperature: sampling.temperature, top_p: sampling.topP, top_k: sampling.topK,
    ...(flag("--no-reasoning-effort") || !reasoningEffort ? {} : {reasoning_effort: reasoningEffort}),
  };
  const stamp = new Date().toISOString();
  process.stdout.write(`[${new Date().toLocaleTimeString()}] ${p.id} ... `);
  try {
    const r = await chat(request, timeoutMs);
    if (!r.content.trim()) throw new Error(`Empty final content (finish_reason=${r.finish}, reasoning chars=${r.reasoning.length})`);
    const usage = {};
    if (Number.isFinite(r.usage?.prompt_tokens)) usage.inputTokens = r.usage.prompt_tokens;
    if (Number.isFinite(r.usage?.completion_tokens)) usage.outputTokens = r.usage.completion_tokens;
    const record = {
      runId: `${meta.experimentId}__${p.task.id}__${p.track}__r${p.rep}`,
      taskId: p.task.id, track: p.track, model: MODEL_LABEL, provider: "lm-studio", promptVersion: promptVersion[p.track],
      settings: {
        client: "scripted /v1/chat/completions (streaming, single user message, no system prompt)",
        lmStudio: meta.provider?.version, runtime: `${meta.provider?.runtime} ${meta.provider?.runtimeVersion}`,
        contextLength: meta.context.configuredContextTokens, gpuOffloadLayers: meta.hardware?.gpuOffloadLayers,
        cpuThreads: meta.hardware?.cpuThreadPoolSize, ...sampling,
        ...(meta.reasoning ? {reasoning: meta.reasoning} : {}), quantization: meta.model.quantization,
        hardware: `${meta.hardware?.gpu}; ${meta.hardware?.systemRamGB}GB RAM`,
        usageNote: "outputTokens is provider completion_tokens and may include reasoning tokens",
      },
      attempt: 1, output: r.content, durationMs: r.durationMs,
      ...(Object.keys(usage).length ? {usage} : {}), timestamp: stamp,
    };
    writeFileSync(file, JSON.stringify({record, reasoning: r.reasoning, finishReason: r.finish, ttftMs: r.ttftMs, request, rawOutputFile: p.id + ".txt"}, null, 2));
    writeFileSync(join(rawDir, p.id + ".txt"), r.content);
    rmSync(join(rawDir, p.id + ".error.json"), {force: true});
    done++;
    console.log(`ok ${(r.durationMs / 1000).toFixed(1)}s, out=${usage.outputTokens ?? "?"} tok, reasoning=${r.reasoning.length} chars, finish=${r.finish}`);
  } catch (e) {
    failed++;
    writeFileSync(join(rawDir, p.id + ".error.json"), JSON.stringify({id: p.id, at: stamp, error: String(e.message ?? e)}, null, 2));
    console.log("FAILED: " + (e.message ?? e));
  }
}
console.log(`\nDone: ${done} new, ${failed} failed. Built ${attemptsFile} with ${buildJsonl()} records.`);
if (failed) console.log("Failures are in raw/*.error.json; re-run the same command to retry only those. Empty/failed generations cannot be written to the JSONL (the evaluator rejects empty output): report them separately.");
