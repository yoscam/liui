#!/usr/bin/env node
// Progress and ETA for a scripted run. Usage: node packages/benchmark/tools/run-status.mjs --run-dir <dir> [--reps 3]
import {readdirSync, readFileSync, existsSync} from "node:fs";
import {join, resolve} from "node:path";
const repo = resolve(import.meta.dirname, "../../..");
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const runDir = opt("--run-dir");
if (!runDir) { console.error("Usage: run-status.mjs --run-dir <dir> [--reps 3]"); process.exit(2); }
const reps = Number(opt("--reps", "3"));
const d = join(resolve(repo, runDir), "raw");
if (!existsSync(d)) { console.log("No raw/ directory yet."); process.exit(0); }
const taskCount = readdirSync(join(repo, "packages/benchmark/tasks")).filter(f => f.endsWith(".json")).length;
const perTrack = taskCount * reps, total = perTrack * 3;
const fl = readdirSync(d);
const rs = fl.filter(f => f.endsWith(".json") && !f.includes(".error")).map(f => JSON.parse(readFileSync(join(d, f), "utf8")));
const errors = fl.filter(f => f.includes(".error"));
console.log(`done ${rs.length}/${total}; errors: ${errors.join(", ") || "none"}`);
const fence = "`".repeat(3);
for (const j of rs) {
  const r = j.record;
  console.log([r.taskId, r.track, "r" + r.runId.slice(-1), (r.durationMs / 1000).toFixed(0) + "s", "out=" + r.usage?.outputTokens,
    "reasoningChars=" + j.reasoning.length, "finish=" + j.finishReason, "fenced=" + r.output.trimStart().startsWith(fence),
    "think=" + /<think>/i.test(r.output), "ttft=" + (j.ttftMs / 1000).toFixed(0) + "s"].join("  "));
}
const by = {};
for (const j of rs) (by[j.record.track] ??= []).push(j.record.durationMs / 1000);
const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
const m = Object.fromEntries(Object.entries(by).map(([t, v]) => [t, mean(v)]));
console.log("mean seconds per track:", Object.fromEntries(Object.entries(m).map(([t, v]) => [t, Math.round(v)])));
if (rs.length) {
  const remaining = {html: perTrack, react: perTrack, liui: perTrack};
  for (const j of rs) remaining[j.record.track]--;
  const missing = Object.keys(remaining).filter(t => !(t in m));
  const est = Object.entries(remaining).reduce((s, [t, n]) => s + n * (m[t] ?? mean(Object.values(m))), 0);
  console.log(`remaining ${total - rs.length}; ETA ~${(est / 3600).toFixed(1)} h${missing.length ? ` (rough: no data yet for ${missing.join(", ")})` : ""}`);
}
