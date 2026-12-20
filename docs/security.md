# Security model

## M0 guarantees
- JSON schema rejects unknown object keys.
- Component names are an enum, not dynamic imports.
- Runtime requires every component to be registered.
- Component props are checked against explicit allowlists.
- Runtime validation applies serialized-size, node-count, and nesting-depth limits.
- Actions are identifiers only; there is no executable handler field.

## Future requirements
- Bind local services to `127.0.0.1` by default.
- Never evaluate generated code or inject model-provided HTML.
- Keep preview rendering separate from the MCP process.
- Require explicit registration and authorization for every action.
- Do not fetch arbitrary URLs by default.
- Test oversized payloads, deeply nested nodes, unknown props, and action spoofing.