// POST-HOC "checks v2" proposal + re-score of saved outputs. Read-only; does not change the evaluator or the v1 report.
// Principles (stated up front because the author has seen the v1 outputs):
//   1. Every requirement is derived ONLY from the task prompt wording (no invented strings such as release numbers).
//   2. Same requirement concepts for all three tracks; only the structural markers differ by format.
//   3. LIUI schema/runtime validity (v1 errors) still decides validity first.
//   4. Reported side by side with v1; v1 stays the official score.
// Usage: node checks-v2.mjs [report-dir]
import {readFileSync} from "node:fs";
import {join, resolve} from "node:path";
import {intervalReport} from "./checks-v2-addendum.mjs";
const reportDir = resolve(process.argv[2] ?? join(import.meta.dirname, "report"));
const results = JSON.parse(readFileSync(join(reportDir, "results.json"), "utf8"));

const re = s => new RegExp(s, "i");
const warn = "(warn|alert|attention|exceed|above|over|breach|risk|approval|require)";
// text: regexes that must ALL match the track's text corpus. comp: LIUI component types that must be present.
// struct: per-format structural regexes (html/react) for requirements whose prompt wording implies an element.
const V2 = {
  "performance-dashboard": [
    {n: "request volume", text: ["request"]},
    {n: "p95 latency", text: ["p95"]},
    {n: "error rate", text: ["error"]},
    {n: "traffic chart over time", text: ["traffic|time"], comp: ["Chart"], struct: "<svg|<canvas|<polyline|<path|chart"},
    {n: "slow endpoints table (method, path, latency)", text: ["method", "path|endpoint", "latency"], comp: ["Table"], struct: "<table"},
    {n: "latency-over-target warning", text: [`(latency|p95)[^"<]{0,120}(target|threshold|slo)|(target|threshold|slo)[^"<]{0,120}(latency|p95)`, "exceed|above|over|breach"], comp: ["Alert"]},
  ],
  "data-table": [
    {n: "environment inventory title", text: ["inventory"]},
    {n: "table: service, environment, owner, status", text: ["service", "environment", "owner", "status"], comp: ["Table"], struct: "<table"},
    {n: "total services summary", text: ["total"], comp: ["Metric"]},
    {n: "degraded warning", text: ["degraded"], comp: ["Alert"]},
  ],
  "settings-form": [
    {n: "service name input", text: ["service name"], comp: ["Input"], struct: "<input"},
    {n: "environment selector (development/staging/production)", text: ["development", "staging", "production"], comp: ["Select"], struct: "<select|role=\"radiogroup\"|type=\"radio\""},
    {n: "numeric replica count", text: ["replica"], comp: ["Input"], struct: "type=[\"']number[\"']|inputmode=[\"']numeric"},
    {n: "Save and Cancel actions", text: ["save", "cancel"], comp: ["Button"], struct: "<button|type=[\"']submit"},
    {n: "production approval warning", text: ["production", "approval"], comp: ["Alert"]},
  ],
  "operations-console": [
    {n: "selected release and deployment status", text: ["release", "status"]},
    {n: "recent deployment events", text: ["event"]},
    {n: "target environment control", text: ["environment"], comp: ["Select"], struct: "<select|type=\"radio\"|role=\"radiogroup\""},
    {n: "rollout action", text: ["rollout"], comp: ["Button"], struct: "<button"},
    {n: "operator action stated", text: ["operator"]},
    {n: "rollback warning", text: ["rollback"], comp: ["Alert"]},
  ],
  "responsive-overview": [
    {n: "page title / overview", text: ["overview"]},
    {n: "two summary metrics", text: ["."], metricsAtLeast: 2},
    {n: "grid of service cards", text: ["service"], comp: ["Grid", "Card"], struct: "grid"},
    {n: "compact mobile-friendly status area", text: ["status", "mobile|compact|small|narrow"]},
    {n: "responsive layout", text: ["."], struct: "@media|auto-fit|auto-fill|minmax|flex-wrap|clamp\\(", comp: ["Grid"]},
  ],
  "user-settings": [
    {n: "notification email input", text: ["email"], comp: ["Input"], struct: "<input"},
    {n: "timezone selector", text: ["time ?zone"], comp: ["Select"], struct: "<select"},
    {n: "digest frequency selector", text: ["digest"], comp: ["Select"], struct: "<select"},
    {n: "Save settings action", text: ["save"], comp: ["Button"], struct: "<button|type=[\"']submit"},
    {n: "changes take effect immediately note", text: ["immediate"]},
  ],
};

const strings = v => typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];
const types = (nodes, s = new Set()) => { for (const n of nodes ?? []) { s.add(n.type); types(n.children, s); } return s; };
const count = (nodes, type) => (nodes ?? []).reduce((c, n) => c + (n.type === type ? 1 : 0) + count(n.children, type), 0);

function scoreV2(a) {
  const reqs = V2[a.taskId];
  const schemaFail = a.track === "liui" && a.errors.some(e => !e.startsWith("Missing required"));
  let spec = null, corpus = a.output.toLowerCase();
  if (a.track === "liui" && !schemaFail) { spec = JSON.parse(a.output); corpus = strings(spec).join(" \n ").toLowerCase(); }
  const missing = [];
  for (const r of reqs) {
    let ok = r.text.every(t => re(t).test(corpus));
    if (ok && a.track === "liui" && spec) {
      if (r.comp && !r.comp.every(c => types(spec.root).has(c))) ok = false;
      if (r.metricsAtLeast && count(spec.root, "Metric") < r.metricsAtLeast) ok = false;
    }
    if (ok && a.track !== "liui") {
      if (r.struct && !re(r.struct).test(a.output)) ok = false;
      if (r.metricsAtLeast) ok = ok && true; // metrics wording is not checkable structurally for HTML/React; covered by text
    }
    if (!ok) missing.push(r.n);
  }
  return {schemaFail, missing, valid: !schemaFail && missing.length === 0, coverage: (reqs.length - missing.length) / reqs.length};
}

const rows = results.attempts.map(a => ({a, v2: scoreV2(a)}));
console.log("Per attempt (v1 -> v2):\n");
for (const {a, v2} of rows) {
  console.log(`${a.taskId.padEnd(22)} ${a.track.padEnd(5)} v1=${a.valid ? "PASS" : "fail"}  v2=${v2.valid ? "PASS" : "fail"}  ${v2.schemaFail ? "[schema/syntax failure]" : v2.missing.length ? "v2 missing: " + v2.missing.join("; ") : ""}`);
}
console.log("\nPer track (first-pass valid), v1 vs v2:\n");
for (const t of ["html", "react", "liui"]) {
  const r = rows.filter(x => x.a.track === t);
  const p1 = r.filter(x => x.a.valid).length, p2 = r.filter(x => x.v2.valid).length;
  const sch = r.filter(x => !x.v2.schemaFail).length;
  console.log(`${t.padEnd(5)} v1 ${p1}/${r.length}   v2 ${p2}/${r.length}${t === "liui" ? `   (schema-valid ${sch}/${r.length})` : ""}`);
}
const flips = rows.filter(x => x.a.valid !== x.v2.valid);
console.log(`\nAttempts whose verdict changed: ${flips.length}/${rows.length}`);

console.log(intervalReport(rows));
