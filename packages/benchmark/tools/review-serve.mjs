// Static server for the review kit (loopback only, key.json withheld).
// Usage: node packages/benchmark/tools/review-serve.mjs <review-dir> [port]   (default port 8791)
import http from "node:http";
import {readFile} from "node:fs/promises";
import {extname, join, normalize, resolve} from "node:path";
if (!process.argv[2]) { console.error("Usage: review-serve.mjs <review-dir> [port]"); process.exit(2); }
const root = resolve(process.argv[2]);
const port = Number(process.argv[3] ?? 8791);
const types = {".html": "text/html; charset=utf-8", ".json": "application/json", ".js": "text/javascript", ".css": "text/css"};
http.createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = normalize(join(root, p === "/" ? "index.html" : p));
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    if (/key\.json$/i.test(file)) { res.writeHead(404).end("hidden while rating"); return; }  // keep the blind key out of the browser
    const body = await readFile(file);  // read first so a missing file yields a clean 404
    res.writeHead(200, {"Content-Type": types[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store"});
    res.end(body);
  } catch { if (!res.headersSent) res.writeHead(404); res.end("not found"); }
}).listen(port, "127.0.0.1", () => console.log(`Review kit: http://127.0.0.1:${port}/  (serving ${root})`));
