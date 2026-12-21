// Failure analysis for M6 results (read-only).
// Usage: node packages/benchmark/tools/failure-analysis.mjs --run-dir <dir>   (reads <dir>/report/results.json and <dir>/raw/)
//  1. Corpus audit: is each required phrase/keyword actually derivable from the task prompt?
//  2. Failure classification per attempt (syntax / schema / feature-miss / pass).
//  3. Per-check miss frequency and repetition consistency (which failures repeat).
//  4. Reasoning-effort observations (needs raw/*.json from lmstudio-generate.mjs).
import {readFileSync, readdirSync, existsSync} from "node:fs";
import {join, resolve} from "node:path";
const repo = resolve(import.meta.dirname, "../../..");
const ra = process.argv.slice(2);
const runDirArg = ra.includes("--run-dir") ? ra[ra.indexOf("--run-dir") + 1] : null;
if (!runDirArg) { console.error("Usage: failure-analysis.mjs --run-dir <dir>"); process.exit(2); }
const reportDir = resolve(repo, runDirArg, "report");
const rawDir = resolve(repo, runDirArg, "raw");
const results = JSON.parse(readFileSync(join(reportDir, "results.json"), "utf8"));
const tdir = join(repo, "packages/benchmark/tasks");
const tasks = Object.fromEntries(readdirSync(tdir).filter(f => f.endsWith(".json")).map(f => JSON.parse(readFileSync(join(tdir, f), "utf8"))).map(t => [t.id, t]));
const norm = s => s.toLowerCase().replace(/[^a-z0-9<> ]+/g, " ").replace(/\s+/g, " ").trim();

console.log("# 1. Corpus audit: required checks vs. task prompt\n");
console.log("('derivable' = the phrase text appears in the prompt; 'partial' = some of its words do; 'not in prompt' = the model has no way to know it)\n");
let total = 0, notDerivable = 0;
for (const t of Object.values(tasks)) {
  const p = norm(t.prompt);
  const rows = [];
  for (const [track, list] of [["liui text", t.checks.liuiText], ["html", t.checks.html], ["react", t.checks.react]]) {
    for (const phrase of list) {
      if (["function", "<table", "<form", "<main"].includes(phrase)) continue; // structural markers, not content
      const words = norm(phrase).split(" ");
      const full = p.includes(norm(phrase));
      const part = words.some(w => w.length > 2 && p.includes(w));
      total++; const status = full ? "derivable" : part ? "partial" : "NOT IN PROMPT"; if (!full) notDerivable++;
      if (!full) rows.push(`   ${track.padEnd(9)} "${phrase}" -> ${status}`);
    }
  }
  console.log(`${t.id}:${rows.length ? "\n" + rows.join("\n") : " all checks derivable from prompt"}`);
}
console.log(`\nChecks not literally derivable from the prompt: ${notDerivable}/${total}\n`);

console.log("# 2. Failure classification\n");
const reasoning = {};
if (existsSync(rawDir)) for (const f of readdirSync(rawDir).filter(f => f.endsWith(".json") && !f.includes(".error"))) { const j = JSON.parse(readFileSync(join(rawDir, f), "utf8")); reasoning[j.record.runId] = {chars: j.reasoning.length, tokens: j.record.usage?.outputTokens, s: j.record.durationMs / 1000, finish: j.finishReason}; }
const classify = a => {
  if (a.valid) return "pass";
  if (a.track === "liui") {
    if (a.errors.some(e => /not valid JSON/i.test(e))) return "syntax (invalid JSON)";
    if (a.errors.length) return "schema (validation errors)";
    const t = tasks[a.taskId];
    const missingText = a.missingFeatures.filter(m => t.checks.liuiText.includes(m)), missingComp = a.missingFeatures.filter(m => t.checks.liuiComponents.includes(m));
    return missingComp.length ? "missing component" : "text-check miss only";
  }
  return a.errors.some(e => !e.startsWith("Missing required")) ? "structural" : "feature-check miss";
};
const rows = results.attempts.map(a => ({a, kind: classify(a), rep: a.runId.match(/__r(\d+)$/)[1]}));
const counts = {};
for (const r of rows) { const k = r.a.track + " | " + r.kind; counts[k] = (counts[k] ?? 0) + 1; }
for (const [k, v] of Object.entries(counts).sort()) console.log(String(v).padStart(3), k);

console.log("\n# 3. Per-check miss frequency\n");
const miss = {};
for (const {a} of rows) for (const m of a.missingFeatures) { const k = `${a.taskId} / ${a.track} / "${m}"`; (miss[k] ??= {miss: 0, of: 0}).miss++; }
const attemptsPer = {}; for (const {a} of rows) { const k = `${a.taskId}/${a.track}`; attemptsPer[k] = (attemptsPer[k] ?? 0) + 1; }
for (const [k, v] of Object.entries(miss).sort((x, y) => y[1].miss - x[1].miss)) { const [task, track] = k.split(" / "); console.log(`${String(v.miss).padStart(2)}/${attemptsPer[task + "/" + track]}  ${k}`); }

console.log("\n# 4. Repetition consistency (per task x track)\n");
const cells = {};
for (const r of rows) (cells[`${r.a.taskId} | ${r.a.track}`] ??= []).push(`r${r.rep}:${r.kind}`);
const reps = new Set(rows.map(r => r.rep)).size;
if (reps < 2) console.log("(only one repetition available; consistency cannot be assessed yet)");
else for (const [k, v] of Object.entries(cells).sort()) console.log(k.padEnd(36), v.sort().join("  "));

console.log("\n# 5. Reasoning and cost\n");
const byOutcome = {};
for (const {a, kind} of rows) { const r = reasoning[a.runId]; if (!r) continue; (byOutcome[a.track + " | " + (kind === "pass" ? "pass" : "fail")] ??= []).push(r); }
const mean = v => v.reduce((s, x) => s + x, 0) / v.length;
for (const [k, v] of Object.entries(byOutcome).sort()) console.log(k.padEnd(14), `n=${v.length}`, `mean reasoning chars=${Math.round(mean(v.map(x => x.chars)))}`, `mean out tokens=${Math.round(mean(v.map(x => x.tokens ?? 0)))}`, `mean s=${Math.round(mean(v.map(x => x.s)))}`);
console.log("non-'stop' finish reasons:", Object.entries(reasoning).filter(([, r]) => r.finish !== "stop").map(([id, r]) => id + ":" + r.finish).join(", ") || "none");
