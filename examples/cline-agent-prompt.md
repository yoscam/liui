# Cline prompt: generate and preview a LIUI screen

Paste this into a Cline task after the LIUI API and MCP server are connected.

```text
Use the LIUI MCP tools to create a compact performance dashboard.

1. Call liui_list_components first. Use only the listed component types and allowed properties.
2. Create a version 1.0 UI spec with ID "cline-performance-dashboard".
3. Include a title, three KPI cards (throughput, p95 latency, error rate), and a small table with representative endpoint rows.
4. Keep all content as JSON data. Do not generate HTML, JSX, JavaScript, event handlers, or arbitrary action code.
5. Call liui_validate_spec with the complete spec. If validation fails, correct the JSON and validate again.
6. Call liui_submit_spec only after validation succeeds.
7. Report the returned spec ID and tell me to select it under Agent submissions in LIUI Studio and click Preview.
8. Do not edit repository files for this task.
```

The Studio list refreshes automatically every 1.5 seconds. The user explicitly chooses which saved spec to preview; submission does not overwrite the local editor buffer.
