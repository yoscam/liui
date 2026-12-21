// Appended report section helper: Wilson 95% intervals and per-task counts. Imported by checks-v2.mjs.
export const wilson = (k, n, z = 1.96) => {
  if (!n) return null;
  const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)];
};
export const pct = x => (100 * x).toFixed(0) + "%";
export function intervalReport(rows, tracks = ["html", "react", "liui"]) {
  const lines = ["\nPer track with Wilson 95% intervals (runs within a task are not independent; treat intervals as optimistic):\n"];
  for (const t of tracks) {
    const r = rows.filter(x => x.a.track === t), n = r.length;
    const f = (label, k) => { const w = wilson(k, n); return `${label} ${k}/${n}` + (w ? ` [${pct(w[0])}-${pct(w[1])}]` : ""); };
    lines.push(`${t.padEnd(5)} ${f("v1", r.filter(x => x.a.valid).length)}   ${f("v2", r.filter(x => x.v2.valid).length)}` + (t === "liui" ? `   ${f("schema-valid", r.filter(x => !x.v2.schemaFail).length)}` : ""));
  }
  lines.push("\nPer task x track (passes / repetitions), v1 | v2:\n");
  const tasks = [...new Set(rows.map(x => x.a.taskId))].sort();
  lines.push("task".padEnd(24) + tracks.map(t => t.padEnd(14)).join(""));
  for (const task of tasks) {
    lines.push(task.padEnd(24) + tracks.map(t => {
      const r = rows.filter(x => x.a.taskId === task && x.a.track === t);
      return `${r.filter(x => x.a.valid).length}/${r.length} | ${r.filter(x => x.v2.valid).length}/${r.length}`.padEnd(14);
    }).join(""));
  }
  return lines.join("\n");
}
