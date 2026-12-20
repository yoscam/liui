# Security model

## Implemented guarantees

- JSON schema rejects unknown object keys and unsupported component names.
- Runtime requires every component to be registered and checks props against explicit allowlists.
- Runtime validation applies serialized-size, node-count, and nesting-depth limits.
- Node IDs and declared action IDs are unique; action references must resolve to declarations in the same spec.
- Actions are identifiers only. A spec cannot create, replace, or execute a handler.
- The host-owned ActionRegistry dispatches only handlers explicitly registered by trusted host code.
- Dispatch refuses undeclared actions and declared actions without a registered handler.
- Action handlers receive a deep-cloned, recursively frozen snapshot of UI state; no model-generated code is evaluated.
- React renders model-provided strings as text; no raw HTML injection path is provided.
- The local HTTP service binds only to loopback and applies a request-body size limit.
- The HTTP service does not enable CORS or fetch arbitrary URLs.
- MCP tools expose only validation, storage, retrieval and component discovery; they cannot execute UI actions.

## Host integration requirements

- Treat UI state as untrusted input. Validate values again at the boundary of every sensitive host action.
- Register only narrowly scoped handlers; do not expose generic shell, filesystem, network, or arbitrary function execution.
- Keep the local API on loopback. Do not expose it on a LAN or public interface.
- Add authentication, origin protections, rate limits and an explicit threat-model review before any remote deployment.
- Keep preview rendering separate from the MCP process.
- Do not fetch arbitrary URLs by default.
- Add per-action authorization, confirmation, and audit logging when actions can mutate files, run commands, or access external systems.
