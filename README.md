# Local Intelligent UI (LIUI)

A model-independent, local-first declarative UI runtime for AI coding agents and interactive applications.

An agent describes an interface using a constrained, versioned JSON specification. LIUI validates it and renders it through an allowlisted component catalog. Form state is host-managed; actions are routed through host-registered IDs, never generated JavaScript.

## Current implementation

- Versioned Zod schema and ten-component catalog.
- React/Vite Studio with live preview and automatic discovery of agent submissions.
- Runtime limits for payload size, depth, node count and component properties.
- Host-owned ActionRegistry; declared actions do not execute unless a trusted host handler is registered.
- Loopback-only HTTP API for validation, persistent submission, listing, retrieval and component discovery.
- Official Model Context Protocol (MCP) stdio server for Cline and other compatible agents.
- Typed TypeScript client and API/MCP end-to-end tests.
- Initial M6 benchmark corpus and deterministic evaluator for HTML, React and LIUI outputs.

## UI examples

See the [UI examples gallery](docs/examples.md) for illustrated performance dashboard, deployment console and service health examples, each with a corresponding JSON specification.

## Quick start

Requirements: Node.js 20.18–22.x and pnpm 10.26.1 (enforced by the repository configuration).

Terminal 1 — API:

```bash
pnpm install --frozen-lockfile
pnpm dev:api
```

Terminal 2 — Studio:

```bash
pnpm dev:studio
```

Open the Vite URL printed by Studio. The API listens on `http://127.0.0.1:4317`. Studio discovers new submissions automatically and refreshes its list every 1.5 seconds.

Submitted specs persist in `.liui/specs.json` and survive API restarts. Set `LIUI_DATA_DIR` to choose another local directory.

## Cline / MCP integration

1. Keep the LIUI API running (`pnpm dev:api`).
2. Add the contents of `examples/cline-mcp-config.json` to your Cline MCP settings. Adjust `cwd` to the absolute path of your local clone.
3. Restart or reconnect the MCP server in Cline.
4. Ask the agent to call `liui_list_components`, draft a spec, call `liui_validate_spec`, and then `liui_submit_spec`.
5. In Studio, select the new item under **Agent submissions** and click **Preview**. A ready-to-run prompt is in [examples/cline-agent-prompt.md](examples/cline-agent-prompt.md).

The MCP server uses stdio and connects to the local HTTP API. Set `LIUI_API_URL` if the API uses a different loopback port.

### MCP tools

| Tool | Purpose |
|---|---|
| `liui_list_components` | Discover supported components and props |
| `liui_validate_spec` | Validate without storing |
| `liui_submit_spec` | Validate and persist |
| `liui_list_specs` | List specs available in Studio |
| `liui_get_spec` | Retrieve a stored spec |

## HTTP API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/v1/components` | Component catalog |
| GET | `/v1/specs` | List saved spec metadata |
| POST | `/v1/specs/validate` | Validate a JSON spec |
| POST | `/v1/specs` | Validate and persist a spec |
| GET | `/v1/specs/:id` | Retrieve a stored spec |

Validation failures return HTTP 422 with structured errors. Duplicate IDs return 409. Requests are limited to 256 KB; the store holds up to 2,000 specs.

## Benchmarking

The six-task corpus compares direct HTML, React and LIUI JSON generation. Dependencies are pinned in `pnpm-lock.yaml`; use `pnpm install --frozen-lockfile` for reproducible installs. Run `pnpm benchmark:check` to validate task/reference assets. See [the benchmark overview](docs/benchmarking.md), [frozen prompt pack](docs/benchmark-prompts.md) and [Qwen4 local runbook](docs/qwen4-benchmark-runbook.md) for the reproducible workflow. The harness does not invoke an LLM; model runs are performed separately and then evaluated.

## Security model

- The API only binds to loopback addresses; non-loopback hosts are rejected.
- No CORS access is enabled and no arbitrary URL fetching is performed.
- Incoming specs are data only. No model-generated code, HTML, expressions, or scripts are evaluated.
- Persisted specs are validated on write and on load.
- MCP tools expose only validation, storage, listing, retrieval and component discovery.
- UI action execution remains separate and requires host-registered handlers.
- The local JSON store is unencrypted local data; do not put secrets in UI specs.

Do not expose the API on a LAN or public interface. Remote deployment requires a separate authenticated gateway, origin controls and an explicit threat-model review.

## Development

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm benchmark:check
pnpm build
```

See [docs/development.md](docs/development.md), [docs/architecture.md](docs/architecture.md), [docs/security.md](docs/security.md), [docs/benchmarking.md](docs/benchmarking.md), and the [product and engineering roadmap](docs/roadmap.md).

## Roadmap

- **Completed — M0–M5:** foundation, renderer, agent integration, persistence workflow and hardening.
- **In progress — M6:** evaluation corpus and benchmark harness.
- **Planned — M7:** prompt engineering and model guidance.
- **Planned — M8:** component system v2.
- **Planned — M9:** visual quality, real renderer screenshots and regression testing.
- **Planned — M10:** secure hosted deployment and extensibility.

See [docs/roadmap.md](docs/roadmap.md) for goals, scope, acceptance criteria, dependencies and cross-cutting principles.

LIUI does not host or invoke an LLM. The coding agent communicates with its configured model provider and uses LIUI as a separate UI-specification service.

## License

MIT