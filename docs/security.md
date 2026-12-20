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
- The local HTTP service binds only to loopback and applies a request-body size limit.\n- JSON POST endpoints require `Content-Type: application/json`; browser requests with an unapproved `Origin` or `Sec-Fetch-Site: cross-site` are rejected.\n- The default browser-origin allowlist is the local Vite Studio origin (`localhost:5173` and `127.0.0.1:5173`); additional exact origins can be configured explicitly.\n- Schema input is bounded by serialized size, structural depth, and value count before recursive schema parsing.\n- Component-specific property rules validate value types, ranges, enums, and required fields.\n- Persistence startup enforces the 2,000-entry limit, validates timestamps, and caps the store file at 64 MB.
- The HTTP service does not enable CORS or fetch arbitrary URLs.
- Persisted specs are validated on write and again when the store is loaded. Writes use a temporary file followed by atomic rename.
- MCP tools expose only validation, storage, listing, retrieval and component discovery; they cannot execute UI actions.

## Local data

The default store is `.liui/specs.json` under the API process working directory. It is local, unencrypted application data. The directory is excluded from Git. Use filesystem permissions appropriate for the machine and do not place secrets in UI specs. The store is intended for one local API process; it is not a multi-user database or a synchronization mechanism.

## Host integration requirements

- Treat UI state as untrusted input. Validate values again at the boundary of every sensitive host action.
- Register only narrowly scoped handlers; do not expose generic shell, filesystem, network, or arbitrary function execution.
- Keep the local API on loopback. Do not expose it on a LAN or public interface.
- Add authentication, origin protections, rate limits and an explicit threat-model review before any remote deployment.
- Keep preview rendering separate from the MCP process.
- Do not fetch arbitrary URLs by default.
- Add per-action authorization, confirmation, and audit logging when actions can mutate files, run commands, or access external systems.
