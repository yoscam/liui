// One repair attempt for records that already failed. Does not regenerate attempt 1.
//
// Uses a repair instruction: m6-repair-v1 (frozen, docs/benchmark-prompts.md) or m7-repair-v2 (docs/benchmark-prompts-repair-v2.md). One user message, no system prompt.
// Attempt 2 keeps the original runId, model and promptVersion so the evaluator groups it with attempt 1.
// The repair instruction identity is recorded on the attempt, not as a new promptVersion.
//
// Usage (from the repository root):
//   $env:LM_API_TOKEN="..."
//   pnpm --filter @liui/benchmark exec tsx tools/lmstudio-repair.ts --run-dir benchmark-runs/<experiment> --from benchmark-runs/<source>/raw --metadata benchmark-runs/<source>/run-metadata.json
//
// Options:
//   --run-dir <dir>     required; receives raw/ and attempts.jsonl. Does not write into --from.
//   --from <dir>        required; source raw/ directory of finished first-pass records
//   --metadata <file>   required; sampling and model identity (the source run's metadata is fine)
//   --track <name>      only this track (default liui)
//   --timeout-min <n>   per-repair hard timeout (default 90)
//   --repair-prompt <v> m6-repair-v1 (default, frozen) or m7-repair-v2
//   --dry-run           print the failed records, their errors, and the first repair prompt
//
// Only records that fail the current evaluator are repaired, once. Re-running skips a finished attempt 2.

import {createHash} from "node:crypto";
import {existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {join, resolve} from "node:path";
import {evaluateAttempt, loadTasks} from "../src/evaluate.ts";
import {fillRepairPrompt} from "../src/repair.ts";
import {chat} from "./lmstudio-chat.mjs";

const repo = resolve(import.meta.dirname, "../../..");
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const opt = (n: string, d?: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const fail = (m: string): never => { console.error(m); process.exit(2); };

const runDirArg = opt("--run-dir") ?? fail("Missing --run-dir <dir>");
const fromArg = opt("--from") ?? fail("Missing --from <raw-dir>");
const metaArg = opt("--metadata") ?? fail("Missing --metadata <file>");
const track = opt("--track", "liui")!;
const timeoutMs = Number(opt("--timeout-min", "90")) * 60_000;
const outDir = resolve(repo, runDirArg);
const fromDir = resolve(repo, fromArg);
const metaPath = resolve(repo, metaArg);
const baseUrl = new URL(process.env.LM_BASE_URL ?? "http://localhost:1234");
const token = process.env.LM_API_TOKEN;

if (!existsSync(metaPath)) fail("Cannot read run metadata: " + metaPath);
if (!existsSync(fromDir)) fail("Cannot read source raw directory: " + fromDir);
const meta = JSON.parse(readFileSync(metaPath, "utf8"));
for (const k of ["temperature", "topP", "topK"]) if (typeof meta.sampling?.[k] !== "number") fail(`sampling.${k} must be a number in run metadata`);
const reasoningEffort = meta.reasoning?.reasoningEffort ? String(meta.reasoning.reasoningEffort).toLowerCase() : null;

const repairPrompt = opt("--repair-prompt", "m6-repair-v1")!;
const repairSource = repairPrompt === "m7-repair-v2"
  ? {file: "docs/benchmark-prompts-repair-v2.md", heading: "## Repair instruction"}
  : repairPrompt === "m6-repair-v1"
    ? {file: "docs/benchmark-prompts.md", heading: "## Repair prompt"}
    : fail("Unknown --repair-prompt " + repairPrompt + " (use m6-repair-v1 or m7-repair-v2)");
const promptDoc = readFileSync(join(repo, repairSource.file), "utf8");
const headingAt = promptDoc.indexOf(repairSource.heading);
if (headingAt < 0) fail("Missing repair prompt heading in " + repairSource.file);
const templateMatch = /```text\r?\n([\s\S]*?)\r?\n```/.exec(promptDoc.slice(headingAt));
if (!templateMatch) fail("Missing repair prompt text block");
const template = templateMatch[1]!;
const repairSha = createHash("sha256").update(template).digest("hex");

const tasks = new Map(loadTasks().map(task => [task.id, task]));
const sourceFiles = readdirSync(fromDir).filter(name => name.endsWith(".json") && !name.endsWith(".error.json")).sort();
const repairs: {id: string; prompt: string; errors: string[]; record: Record<string, unknown>}[] = [];
for (const name of sourceFiles) {
  const saved = JSON.parse(readFileSync(join(fromDir, name), "utf8"));
  const record = saved.record;
  if (!record || record.track !== track || record.attempt !== 1) continue;
  const task = tasks.get(record.taskId);
  if (!task) fail("Unknown task in " + name + ": " + record.taskId);
  const evaluated = evaluateAttempt(record, task);
  if (evaluated.valid) continue;
  const id = name.replace(/\.json$/, "") + "__a2";
  repairs.push({id, prompt: fillRepairPrompt(template, task.prompt, evaluated.errors, record.output), errors: evaluated.errors, record});
}

console.log(`Repair plan: ${repairs.length} failed ${track} records from ${fromDir}`);
console.log(`Repair prompt ${repairPrompt} sha256: ${repairSha}`);
repairs.forEach((item, index) => {
  console.log(String(index + 1).padStart(2), item.id, "—", item.errors[0]?.slice(0, 140) ?? "");
});
if (flag("--dry-run")) {
  const first = repairs[0];
  if (first) {
    const match = /\r?\nPrevious artifact:\r?\n/.exec(first.prompt);
    const head = match ? first.prompt.slice(0, match.index + match[0].length) : first.prompt;
    console.log("\n--- first repair prompt (" + first.id + "), artifact omitted (" + (first.prompt.length - head.length) + " chars) ---\n" + head);
  }
  process.exit(0);
}
if (!repairs.length) { console.log("Nothing to repair."); process.exit(0); }

const rawDir = join(outDir, "raw");
const attemptsFile = join(outDir, "attempts.jsonl");
const lockFile = join(outDir, ".generate.lock");
if (existsSync(lockFile)) {
  let owner: {pid?: number; started?: string} | null = null;
  try { owner = JSON.parse(readFileSync(lockFile, "utf8")); } catch { /* stale */ }
  if (owner?.pid) {
    let alive = true;
    try { process.kill(owner.pid, 0); } catch (error) { alive = (error as NodeJS.ErrnoException).code === "EPERM"; }
    if (alive) fail(`Another generator (pid ${owner.pid}, started ${owner.started}) is already running for ${outDir}.`);
  }
}
mkdirSync(rawDir, {recursive: true});
writeFileSync(lockFile, JSON.stringify({pid: process.pid, started: new Date().toISOString()}));
process.on("exit", () => rmSync(lockFile, {force: true}));
if (!token) fail("Set LM_API_TOKEN (LM Studio > Developer > Server Settings > Manage Tokens).");

function buildJsonl() {
  const byRun = new Map<string, Record<string, unknown>>();
  for (const item of repairs) byRun.set(String(item.record.runId), item.record);
  if (existsSync(rawDir)) {
    for (const name of readdirSync(rawDir).filter(name => name.endsWith(".json") && !name.endsWith(".error.json"))) {
      const record = JSON.parse(readFileSync(join(rawDir, name), "utf8")).record;
      if (record) byRun.set(String(record.runId) + "#" + record.attempt, record);
    }
  }
  const records = [...byRun.values()].sort((a, b) => String(a.runId).localeCompare(String(b.runId)) || Number(a.attempt) - Number(b.attempt));
  writeFileSync(attemptsFile, records.map(record => JSON.stringify(record)).join("\n") + (records.length ? "\n" : ""));
  return records.length;
}

process.on("SIGINT", () => {
  console.log(`\nInterrupted. Built ${attemptsFile} with ${buildJsonl()} records. Re-run to resume.`);
  process.exit(130);
});

let done = 0, failed = 0;
for (const item of repairs) {
  const file = join(rawDir, item.id + ".json");
  if (existsSync(file)) { console.log("skip (exists)", item.id); continue; }
  const request = {
    model: meta.model.id, stream: true, stream_options: {include_usage: true},
    messages: [{role: "user", content: item.prompt}],
    temperature: meta.sampling.temperature, top_p: meta.sampling.topP, top_k: meta.sampling.topK,
    ...(reasoningEffort ? {reasoning_effort: reasoningEffort} : {}),
  };
  const stamp = new Date().toISOString();
  process.stdout.write(`[${new Date().toLocaleTimeString()}] ${item.id} ... `);
  try {
    const response = await chat(baseUrl, token, request, timeoutMs);
    if (!String(response.content).trim()) throw new Error(`Empty final content (finish_reason=${response.finish}, reasoning chars=${response.reasoning.length})`);
    const usage: {inputTokens?: number; outputTokens?: number} = {};
    if (Number.isFinite(response.usage?.prompt_tokens)) usage.inputTokens = response.usage.prompt_tokens;
    if (Number.isFinite(response.usage?.completion_tokens)) usage.outputTokens = response.usage.completion_tokens;
    const first = item.record;
    const record = {
      runId: first.runId, taskId: first.taskId, track: first.track, model: first.model, provider: first.provider, promptVersion: first.promptVersion,
      settings: {
        ...(first.settings as object),
        repairPrompt,
        repairPromptSha256: repairSha,
        client: "scripted repair /v1/chat/completions (streaming, single user message, no system prompt)",
      },
      attempt: 2, output: response.content, durationMs: response.durationMs,
      ...(Object.keys(usage).length ? {usage} : {}), timestamp: stamp,
    };
    writeFileSync(file, JSON.stringify({record, reasoning: response.reasoning, finishReason: response.finish, ttftMs: response.ttftMs, request, rawOutputFile: item.id + ".txt"}, null, 2));
    writeFileSync(join(rawDir, item.id + ".txt"), response.content);
    rmSync(join(rawDir, item.id + ".error.json"), {force: true});
    done++;
    console.log(`ok ${(response.durationMs / 1000).toFixed(1)}s, out=${usage.outputTokens ?? "?"} tok, reasoning=${response.reasoning.length} chars, finish=${response.finish}`);
  } catch (error) {
    failed++;
    writeFileSync(join(rawDir, item.id + ".error.json"), JSON.stringify({id: item.id, at: stamp, error: String(error instanceof Error ? error.message : error)}, null, 2));
    console.log("FAILED: " + (error instanceof Error ? error.message : error));
  }
}
console.log(`\nDone: ${done} new, ${failed} failed. Built ${attemptsFile} with ${buildJsonl()} records.`);
if (failed) console.log("Failures are in raw/*.error.json. Re-run the same command to retry only those.");
