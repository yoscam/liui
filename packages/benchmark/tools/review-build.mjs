#!/usr/bin/env node
// Builds a blinded human-review kit for M6 outputs.
//   node packages/benchmark/tools/review-build.mjs --run-dir <dir> [--rep 1] [--filter substr,substr] [--results <results.json>] [--out <dir>]
// Requires an evaluator report first (pnpm benchmark:run ... --out <runDir>/report) and `pnpm install` (uses esbuild from the pnpm store).
// Output (default <runDir>/review/):
//   index.html            rating UI (serve with review-serve.mjs; shows blind IDs only)
//   artifacts/Rnn.html    standalone, CSP-locked renderings (HTML as-is, React bundled, LIUI via the real Studio renderer)
//   key.json              blind id -> runId/track mapping (do NOT open while rating)
// Untrusted model output: every artifact gets a CSP (no network) and is shown in a sandboxed iframe (no same-origin).
// LIUI specs that fail validation are listed as not renderable and are excluded from rating.

import {createRequire} from "node:module";
import {existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from "node:fs";
import {join, resolve} from "node:path";

const repo = resolve(import.meta.dirname, "../../..");
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const runDirArg = opt("--run-dir");
if (!runDirArg) { console.error("Missing --run-dir <dir> (see the usage header of this file)."); process.exit(2); }
const repFilter = opt("--rep");
const subFilter = opt("--filter")?.split(",");
const resultsPath = resolve(repo, opt("--results", join(runDirArg, "report/results.json")));
const outDir = resolve(repo, opt("--out", join(runDirArg, "review")));

// esbuild (installed transitively via vite/tsx; not a direct dependency)
const esbuildDir = readdirSync(join(repo, "node_modules/.pnpm")).filter(n => /^esbuild@0\.25/.test(n)).sort().pop()
  ?? readdirSync(join(repo, "node_modules/.pnpm")).filter(n => /^esbuild@/.test(n)).sort().pop();
const esbuild = createRequire(import.meta.url)(join(repo, "node_modules/.pnpm", esbuildDir, "node_modules/esbuild"));
const studioNodeModules = join(repo, "apps/studio/node_modules");

const results = JSON.parse(readFileSync(resultsPath, "utf8"));
const tasks = Object.fromEntries(readdirSync(join(repo, "packages/benchmark/tasks")).filter(f => f.endsWith(".json"))
  .map(f => JSON.parse(readFileSync(join(repo, "packages/benchmark/tasks", f), "utf8"))).map(t => [t.id, t]));

// Final answer per run = highest attempt number (here: first pass only).
const byRun = new Map();
for (const a of results.attempts) if (!byRun.has(a.runId) || byRun.get(a.runId).attempt < a.attempt) byRun.set(a.runId, a);
let runs = [...byRun.values()].filter(a => (!repFilter || a.runId.endsWith("__r" + repFilter)) && (!subFilter || subFilter.some(s => a.runId.includes(s))));

// Seeded shuffle for blind order
let seed = 20261221;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
runs = runs.map(r => [rnd(), r]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

const CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'";
const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${CSP}">`;
const shell = (js, css) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${cspMeta}<style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;

function injectCsp(html) {
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + cspMeta);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, m => m + "<head>" + cspMeta + "</head>");
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html);
  return doctype ? html.replace(doctype[0], doctype[0] + cspMeta) : cspMeta + html;
}

async function bundle(entrySource, loader = "tsx") {
  const r = await esbuild.build({
    stdin: {contents: entrySource, loader, resolveDir: join(repo, "apps/studio/src"), sourcefile: "entry.tsx"},
    bundle: true, write: false, outdir: "out", format: "iife", platform: "browser", target: "es2020",
    jsx: "automatic", nodePaths: [studioNodeModules], logLevel: "silent", minify: true,
    define: {"process.env.NODE_ENV": '"production"'}, loader: {".css": "css"},
  });
  const js = r.outputFiles.find(f => f.path.endsWith(".js"))?.text ?? "";
  const css = r.outputFiles.find(f => f.path.endsWith(".css"))?.text ?? "";
  return {js, css};
}

function reactEntry(source) {
  let src = source;
  if (!/export\s+default/.test(src)) {
    const m = /(?:^|\n)\s*(?:export\s+)?(?:function\s+([A-Z]\w*)|const\s+([A-Z]\w*)\s*=)/.exec(src);
    if (!m) throw new Error("No component declaration found");
    src += `\nexport default ${m[1] ?? m[2]};\n`;
  }
  return src;
}

mkdirSync(join(outDir, "artifacts"), {recursive: true});
for (const f of readdirSync(join(outDir, "artifacts"))) rmSync(join(outDir, "artifacts", f));

const key = [], items = [];
let n = 0;
for (const a of runs) {
  const blind = "R" + String(++n).padStart(2, "0");
  const entry = {blind, runId: a.runId, taskId: a.taskId, track: a.track, renderable: true, note: ""};
  try {
    let html;
    if (a.track === "html") {
      if (a.output.trimStart().startsWith("```")) entry.note = "output began with a Markdown fence (rendered as-is)";
      html = injectCsp(a.output);
    } else if (a.track === "react") {
      const userCode = reactEntry(a.output);
      // Stage the model's code as a virtual module next to a generated mount entry.
      const {js, css} = await esbuildReact(userCode);
      html = shell(js, css);
    } else {
      const schemaErrors = a.errors.filter(e => !e.startsWith("Missing required features"));
      if (schemaErrors.length) { entry.renderable = false; entry.note = "LIUI spec failed validation: " + schemaErrors.join("; ").slice(0, 300); }
      else {
        const spec = JSON.parse(a.output);
        const {js, css} = await bundle(
          `import React from "react";import {createRoot} from "react-dom/client";import {UiPreview} from "./renderer";import "./style.css";\n` +
          `createRoot(document.getElementById("root")).render(<div className="preview-content" style={{minHeight:"100vh"}}><UiPreview spec={${JSON.stringify(spec)}}/></div>);`);
        html = shell(js, css);
      }
    }
    if (entry.renderable) writeFileSync(join(outDir, "artifacts", blind + ".html"), html);
  } catch (e) { entry.renderable = false; entry.note = "render error: " + String(e.message ?? e).split("\n")[0].slice(0, 300); }
  key.push(entry);
  if (entry.renderable) items.push({blind, taskId: a.taskId, taskTitle: tasks[a.taskId]?.title ?? a.taskId, taskPrompt: tasks[a.taskId]?.prompt ?? ""});
}

async function esbuildReact(userCode) {
  const virtual = {
    name: "virtual-artifact",
    setup(build) {
      build.onResolve({filter: /^virtual:artifact$/}, () => ({path: "virtual:artifact", namespace: "virtual"}));
      build.onLoad({filter: /.*/, namespace: "virtual"}, () => ({contents: userCode, loader: "jsx", resolveDir: join(repo, "apps/studio/src")}));
    },
  };
  const r = await esbuild.build({
    stdin: {contents: `import React from "react";import {createRoot} from "react-dom/client";import App from "virtual:artifact";createRoot(document.getElementById("root")).render(React.createElement(App));`, loader: "jsx", resolveDir: join(repo, "apps/studio/src")},
    bundle: true, write: false, outdir: "out", format: "iife", platform: "browser", target: "es2020", jsx: "automatic",
    nodePaths: [studioNodeModules], plugins: [virtual], logLevel: "silent", minify: true, define: {"process.env.NODE_ENV": '"production"'},
  });
  return {js: r.outputFiles.find(f => f.path.endsWith(".js"))?.text ?? "", css: r.outputFiles.find(f => f.path.endsWith(".css"))?.text ?? ""};
}

writeFileSync(join(outDir, "key.json"), JSON.stringify(key, null, 2));
writeFileSync(join(outDir, "index.html"), viewer(items));
const bad = key.filter(k => !k.renderable);
console.log(`Review kit: ${items.length} renderable, ${bad.length} not renderable -> ${outDir}`);
for (const b of bad) console.log("  not renderable:", b.runId, "-", b.note);
for (const k of key.filter(k => k.note && k.renderable)) console.log("  note:", k.runId, "-", k.note);

function viewer(list) {
  const data = JSON.stringify(list).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>LIUI M6 blind review</title>
<style>
:root{font-family:system-ui,Segoe UI,sans-serif;color:#1f2937}body{margin:0;display:grid;grid-template-columns:230px 1fr 300px;height:100vh}
aside{border-right:1px solid #d1d5db;overflow:auto;background:#f9fafb}aside h1{font-size:14px;margin:0;padding:12px 14px;border-bottom:1px solid #e5e7eb}
.item{padding:8px 14px;cursor:pointer;border-bottom:1px solid #f1f5f9;font-size:13px;display:flex;justify-content:space-between}.item.sel{background:#dbeafe}.done{color:#059669;font-weight:700}
main{display:flex;flex-direction:column;min-width:0;background:#e5e7eb}.bar{display:flex;gap:8px;align-items:center;padding:8px 12px;background:#fff;border-bottom:1px solid #d1d5db;font-size:13px}
.stage{flex:1;overflow:auto;display:flex;justify-content:center;align-items:flex-start;padding:16px}.frame{background:#fff;box-shadow:0 2px 12px #0003;transform-origin:top center}iframe{border:0;display:block;background:#fff}
.panel{border-left:1px solid #d1d5db;padding:14px;overflow:auto;font-size:13px;background:#fff}.panel h2{font-size:14px;margin:0 0 6px}.prompt{background:#f3f4f6;padding:8px;border-radius:6px;line-height:1.45;margin-bottom:14px}
.scale{display:flex;gap:6px;margin:6px 0 12px}.scale label{flex:1;text-align:center;border:1px solid #d1d5db;border-radius:6px;padding:6px 0;cursor:pointer}.scale input{display:none}.scale label.on{background:#2563eb;color:#fff;border-color:#2563eb}
textarea,input[type=text]{width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:6px;padding:6px;font:inherit}button{padding:6px 10px;border:1px solid #9ca3af;border-radius:6px;background:#fff;cursor:pointer}button.primary{background:#2563eb;color:#fff;border-color:#2563eb}small{color:#6b7280}
</style></head><body>
<aside><h1>Blind review<br><small id="prog"></small></h1><div id="list"></div></aside>
<main><div class="bar"><b id="title"></b><span style="flex:1"></span>
<button id="m">Mobile 390×844</button><button id="d">Desktop 1440×900</button><small id="zoom"></small></div><div class="stage" id="stage"><div class="frame" id="frame"><iframe id="ifr" sandbox="allow-scripts"></iframe></div></div></main>
<div class="panel"><h2 id="tt"></h2><div class="prompt" id="tp"></div>
<b>Visual quality</b> <small>hierarchy, spacing, typography, responsive behavior, density, consistency</small><div class="scale" id="sv"></div>
<b>Interaction quality</b> <small>understandable controls, states, labels/accessibility basics, honest actions</small><div class="scale" id="si"></div>
<b>Notes</b><textarea id="notes" rows="4"></textarea><p><b>Reviewer</b><input type="text" id="rev" placeholder="your name/initials"></p>
<p>Rate at <b>both</b> viewports before scoring. Same rubric for all items.</p>
<details><summary><b>Rubric anchors (same for all items)</b></summary>
<p><b>Visual quality</b><br>1 broken: unreadable, overlapping or clipped content<br>2 poor: weak hierarchy or clear layout problems at one viewport<br>3 acceptable: readable but generic; some spacing, density or hierarchy issues<br>4 good: clear hierarchy, consistent spacing, works at both viewports, minor flaws<br>5 excellent: polished, scannable, no notable issues at either viewport</p>
<p><b>Interaction quality</b><br>1 requested controls missing or misleading (e.g. implies saved or executed actions)<br>2 controls present but unclear, or requested states/warnings missing<br>3 usable: labelled controls, requested states mostly present<br>4 clear labels, requested warnings and states shown, actions presented honestly<br>5 all requested states clear; accessibility basics visible (labels, contrast, sensible control order)</p>
<p>Rate the task as asked: do not reward extra features or penalise a different but reasonable design. Mobile breakage lowers the visual score. Do not guess how it was made.</p></details>
<p><button class="primary" id="exp">Export ratings JSON</button> <button id="next">Next unrated →</button></p><small id="msg"></small></div>
<script>
const ITEMS=${data};const KEY="liui-m6-ratings-v1";const store=JSON.parse(localStorage.getItem(KEY)||"{}");let cur=0,vp="m";
const $=id=>document.getElementById(id);const save=()=>localStorage.setItem(KEY,JSON.stringify(store));
function scale(el,field){el.innerHTML="";for(let v=1;v<=5;v++){const l=document.createElement("label");l.textContent=v;l.onclick=()=>{(store[ITEMS[cur].blind]??={})[field]=v;save();render();};if((store[ITEMS[cur].blind]||{})[field]===v)l.className="on";el.appendChild(l);}}
function renderList(){$("list").innerHTML="";ITEMS.forEach((it,i)=>{const r=store[it.blind]||{};const d=document.createElement("div");d.className="item"+(i===cur?" sel":"");d.innerHTML="<span>"+it.blind+"</span><span class='"+(r.visual&&r.interaction?"done":"")+"'>"+(r.visual&&r.interaction?"✓ "+r.visual+"/"+r.interaction:"")+"</span>";d.onclick=()=>{cur=i;render();};$("list").appendChild(d);});
$("prog").textContent=ITEMS.filter(i=>{const r=store[i.blind]||{};return r.visual&&r.interaction}).length+" / "+ITEMS.length+" rated";}
function fit(){const w=vp==="m"?390:1440,h=vp==="m"?844:900;const f=$("frame"),ifr=$("ifr");ifr.width=w;ifr.height=h;const avail=$("stage").clientWidth-32;const s=Math.min(1,avail/w);f.style.transform="scale("+s+")";f.style.width=w+"px";f.style.height=h+"px";f.style.marginBottom=(h*(s-1))+"px";$("zoom").textContent=Math.round(s*100)+"%";}
function render(){const it=ITEMS[cur];$("title").textContent=it.blind;$("tt").textContent=it.taskTitle;$("tp").textContent=it.taskPrompt;if($("ifr").dataset.id!==it.blind){$("ifr").src="artifacts/"+it.blind+".html";$("ifr").dataset.id=it.blind;}
scale($("sv"),"visual");scale($("si"),"interaction");$("notes").value=(store[it.blind]||{}).notes||"";$("rev").value=localStorage.getItem(KEY+":rev")||"";renderList();fit();}
$("m").onclick=()=>{vp="m";fit();};$("d").onclick=()=>{vp="d";fit();};window.onresize=fit;
$("notes").oninput=e=>{(store[ITEMS[cur].blind]??={}).notes=e.target.value;save();};$("rev").oninput=e=>localStorage.setItem(KEY+":rev",e.target.value);
$("next").onclick=()=>{for(let k=1;k<=ITEMS.length;k++){const i=(cur+k)%ITEMS.length;const r=store[ITEMS[i].blind]||{};if(!(r.visual&&r.interaction)){cur=i;render();return;}}$("msg").textContent="All items rated.";};
$("exp").onclick=()=>{const reviewer=$("rev").value.trim();const out=ITEMS.filter(i=>{const r=store[i.blind]||{};return r.visual&&r.interaction}).map(i=>({blind:i.blind,visual:store[i.blind].visual,interaction:store[i.blind].interaction,...(reviewer?{reviewer}:{}),...(store[i.blind].notes?{notes:store[i.blind].notes}:{})}));
const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:"application/json"}));a.download="ratings-blind.json";a.click();$("msg").textContent="Exported "+out.length+" ratings.";};
render();
</script></body></html>`;
}
