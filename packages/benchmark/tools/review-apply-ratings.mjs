// Maps blind ratings exported from the review kit back to run IDs, in the evaluator's human-ratings format.
// Usage: node packages/benchmark/tools/review-apply-ratings.mjs <ratings-blind.json> <review-dir> <out human-ratings.json>
// Then: pnpm benchmark:run -- --input <attempts.jsonl> --out <report> --metadata <metadata> --ratings <out human-ratings.json>
import {readFileSync, writeFileSync} from "node:fs";
import {join, resolve} from "node:path";
const [blindPath, reviewDirArg, outArg] = process.argv.slice(2);
if (!blindPath || !reviewDirArg || !outArg) { console.error("Usage: review-apply-ratings.mjs <ratings-blind.json> <review-dir> <out human-ratings.json>"); process.exit(2); }
const reviewDir = resolve(reviewDirArg);
const key = new Map(JSON.parse(readFileSync(join(reviewDir, "key.json"), "utf8")).map(k => [k.blind, k]));
const blind = JSON.parse(readFileSync(resolve(blindPath), "utf8"));
const out = blind.map(r => {
  const k = key.get(r.blind);
  if (!k) throw new Error("Unknown blind id " + r.blind);
  if (!k.renderable) throw new Error("Blind id " + r.blind + " is not renderable and cannot be rated");
  for (const f of ["visual", "interaction"]) if (!Number.isInteger(r[f]) || r[f] < 1 || r[f] > 5) throw new Error(`${r.blind}: ${f} must be an integer 1-5`);
  return {runId: k.runId, taskId: k.taskId, track: k.track, ...(r.reviewer ? {reviewer: r.reviewer} : {}), visual: r.visual, interaction: r.interaction, ...(r.notes ? {notes: r.notes} : {})};
}).sort((a, b) => a.runId.localeCompare(b.runId));
const outPath = resolve(outArg);
writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");
const unrated = [...key.values()].filter(k => k.renderable && !out.some(o => o.runId === k.runId)).map(k => k.blind);
console.log(`Wrote ${out.length} ratings -> ${outPath}`);
if (unrated.length) console.log("Renderable but not yet rated:", unrated.join(", "));
const skipped = [...key.values()].filter(k => !k.renderable);
if (skipped.length) console.log(`Not renderable (excluded, report separately): ${skipped.map(k => k.runId).join(", ")}`);
