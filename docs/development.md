# Development

## Requirements

- Node.js 20.18–22.x
- pnpm 10.26.1 (the exact version is pinned in `package.json` and enforced by `.npmrc`)

## Setup

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm benchmark:check
pnpm build
```

## Run locally

Start the API:

```bash
pnpm dev:api
```

Start Studio in another terminal:

```bash
pnpm dev:studio
```

Studio polls the API every 1.5 seconds. Agent submissions appear in the Agent submissions selector; choose one and click Preview.

The API defaults to `127.0.0.1:4317`. Configure `LIUI_PORT` to change the port. `LIUI_HOST` accepts loopback addresses only. Browser POST requests are accepted from the local Vite Studio origins (`http://localhost:5173` and `http://127.0.0.1:5173`) by default. Set `LIUI_ALLOWED_ORIGINS` to a comma-separated list of exact origins when using a different local Studio origin; do not add untrusted origins. Non-browser MCP/CLI clients can omit the `Origin` header. Persistent data is written to `.liui/specs.json`; override the directory with `LIUI_DATA_DIR`. The directory is ignored by Git. The store uses an atomic temporary-file replacement and is intended for a single local API process.

## MCP / Cline

Copy the MCP server entry from `examples/cline-mcp-config.json` into Cline's MCP settings. Replace `cwd` with the absolute local repository path. Cline launches the MCP stdio process; the HTTP API is a separate process that must already be running.

Available tools:

- `liui_list_components`: discover supported components and props.
- `liui_validate_spec`: validate a candidate without storing it.
- `liui_submit_spec`: validate and persist a candidate.
- `liui_list_specs`: list saved specs available to Studio.
- `liui_get_spec`: retrieve a saved spec by ID.

Recommended agent sequence: list components, draft the JSON, validate, submit, then tell the user which spec ID to preview in Studio. Studio discovers new submissions automatically.

## HTTP contract

- `GET /health`
- `GET /v1/components`
- `GET /v1/specs` (metadata list, newest first)
- `POST /v1/specs/validate`
- `POST /v1/specs`
- `GET /v1/specs/:id`

The API validates against both the versioned schema and runtime component registry, including component-specific property types and constraints. Schema parsing is pre-bounded for serialized size, nesting depth and value count. A valid spec can be submitted once per ID; duplicate IDs return 409. Invalid specs return 422. Request bodies are limited to 256 KB and the store holds up to 2,000 specs.

## Benchmarking (M6)

The `@liui/benchmark` package provides six tasks with reference HTML, React and LIUI outputs. It evaluates JSONL generation attempts, groups retries by run ID, validates LIUI outputs against the runtime registry, and exports JSON and Markdown reports. See [benchmarking.md](benchmarking.md) and [the package README](../packages/benchmark/README.md).

CI uses `pnpm install --frozen-lockfile`, then validates the task corpus and runs deterministic evaluator tests. Model inference remains an optional local run and requires no cloud credentials.

## Tests

The server test suite covers API validation, duplicate IDs, size limits, persistence across restart, and an MCP client submitting a spec that the Studio read endpoints can immediately retrieve. The benchmark suite covers reference assets, output validation, retry aggregation, token-metadata handling and Markdown export.

## Milestone history

| Milestone | Scope | Status |
|---|---|---|
| M0 | Repository foundation, schema, registry and validation | Complete |
| M1 | React renderer, components, state model and preview | Complete |
| M2 | Host-owned action registry, security tests and renderer hardening | Complete |
| M3 | Loopback HTTP API, MCP agent tools, typed client and integration documentation | Complete |
| M4 | Persistent spec store, Studio discovery/preview workflow and MCP-to-Studio end-to-end test | Complete |
| M5 | Validation preflight limits, component property contracts, browser-origin protections and persistence hardening | Complete |
| M6 | Evaluation corpus, deterministic validation harness and JSON/Markdown reporting | In progress |

## Upcoming milestones

The [product and engineering roadmap](roadmap.md) is the planning source of truth for M6–M10. The sequence is:

- **M6 — Evaluation and benchmarking:** establish comparable HTML, React and LIUI generation results.
- **M7 — Prompt engineering and model guidance:** version prompt assets, few-shot examples and model-optional guidance; evaluate against the M6 regression set.
- **M8 — Component system v2:** improve component contracts, layout, state and interaction semantics based on measured gaps.
- **M9 — Visual quality and regression:** capture actual renderer output, add screenshot regression and accessibility checks.
- **M10 — Deployment and extensibility:** design and validate authenticated hosted deployment, tenant isolation and trusted extension boundaries.

M7 and M8 can proceed in parallel once M6 has a useful baseline. Hosted exposure remains out of scope until M10's security architecture and threat-model acceptance criteria are met.