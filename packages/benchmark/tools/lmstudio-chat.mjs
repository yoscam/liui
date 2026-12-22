// Streaming chat completion against an OpenAI-compatible server (LM Studio).
// No header or body timeout: reasoning models can sit quiet for a long time.
// Callers own the hard timeout.

import http from "node:http";

export function chat(baseUrl, token, body, hardTimeoutMs) {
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
