# UI specification v1.0

A document contains a fixed version, stable ID, optional title and data, optional action descriptors, and one or more root nodes.

Each node has a component `type`, JSON-compatible `props`, optional nested `children`, and an optional action ID reference. An action ID is a reference, never executable code.

```json
{"version":"1.0","id":"hello","root":[{"type":"Stack","props":{"gap":12},"children":[{"type":"Metric","props":{"label":"Throughput","value":1200}}]}]}
```

No JavaScript, HTML fragments, imports, or event-handler source is allowed in this format.