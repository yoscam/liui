# Local Intelligent UI (LIUI)

A model-independent, local-first declarative UI runtime for AI coding agents and interactive applications.

An agent describes an interface using a constrained, versioned JSON specification. LIUI validates it and renders it through an allowlisted component catalog. Form state is host-managed; actions are routed through host-registered IDs, never generated JavaScript.

## Current implementation

- Versioned Zod schema and ten-component catalog.
- React/Vite Studio with live preview.
- Runtime limits for payload size, depth, node count and component properties.
- Host-owned ActionRegistry; declared actions do not execute unless a trusted host handler is registered.
- Loopback-only HTTP API for validation, submission, retrieval and component discovery.
- Official Model Context Protocol (MCP) stdio server for Cline and other compatible agents.
- Typed TypeScript client and API/MCP tests.

## Quick start

Requirements: Node.js 20.18+, pnpm 10.

```bash
pnpm install
pnpm dev:api
```

In a second terminal, start the Studio:

```bash
pnpm dev:studio
```

The API listens on `http://127.0.0.1:4317`. It stores submitted specs in memory; restarting the server clears them.

## Cline / MCP integration

1. Keep the LIUI API running (`pnpm dev:api`).
2. Add the contents of `examples/cline-mcp-config.json` to your Cline MCP settings. Adjust the `cwd` value to the absolute path of your local clone.
3. Restart or reconnect the MCP server in Cline.
4. Ask the agent to call `liui_list_components`, create a spec, call `liui_validate_spec`, and then `liui_submit_spec`.

The MCP server uses stdio and connects to the local HTTP API. Set `LIUI_API_URL` if the API uses a different loopback port.

### MCP tools

| Tool | Purpose |
|---|---|
| `liui_list_components` | Discover supported components and props |
| `liui_validate_spec` | Validate without storing |
| `liui_submit_spec` | Validate and store a spec |
| `liui_get_spec` | Retrieve a stored spec by ID |

## HTTP API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/v1/components` | Component catalog |
| POST | `/v1/specs/validate` | Validate a JSON spec |
| POST | `/v1/specs` | Validate and store a spec |
| GET | `/v1/specs/:id` | Retrieve a stored spec |

Validation failures return HTTP 422 with structured errors. Duplicate IDs return 409. Requests are limited to 256 KB by default.

## Security model

- The API only binds to loopback addresses; non-loopback hosts are rejected.
- No CORS access is enabled and no arbitrary URL fetching is performed.
- Incoming specs are data only. No model-generated code, HTML, expressions, or scripts are evaluated.
- MCP tools expose only validation, storage, retrieval and component discovery.
- UI action execution remains separate and requires host-registered handlers.
- Specs are stored in memory and are not durable or shared across machines.

Do not expose the API on a LAN or public interface. Remote deployment requires a separate authenticated gateway, origin controls and an explicit threat-model review.

## Development

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

See [docs/development.md](docs/development.md), [docs/architecture.md](docs/architecture.md), and [docs/security.md](docs/security.md).

## Roadmap

1. Foundation: schema, validation and component registry.
2. Renderer: components, state and Studio preview.
3. Agent integration: local HTTP API, MCP tools and typed client.
4. Data and actions: richer binding, authorization and examples.
5. Benchmarks: compare JSON UI generation with HTML and React for token cost, correctness, iteration count and rendering quality.

LIUI does not host or invoke an LLM. The coding agent communicates with its configured model provider and uses LIUI as a separate UI-specification service.

## License

MIT
