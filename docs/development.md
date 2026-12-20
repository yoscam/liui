# Development

## Requirements

- Node.js 20.18 or newer
- pnpm 10

## Setup

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

## Run locally

Start the API:

```bash
pnpm dev:api
```

Start the Studio in another terminal:

```bash
pnpm dev:studio
```

Start the MCP stdio process only when the API is running:

```bash
pnpm dev:mcp
```

The API defaults to `127.0.0.1:4317`. Configure `LIUI_PORT` to change the port. `LIUI_HOST` accepts loopback addresses only. The service uses an in-memory store, so submitted specs disappear on restart.

## MCP / Cline

Copy the MCP server entry from `examples/cline-mcp-config.json` into the Cline MCP settings file. Replace `cwd` with the absolute local repository path. Cline launches the MCP stdio process; the HTTP API is a separate process that must already be running.

Available tools: `liui_list_components`, `liui_validate_spec`, `liui_submit_spec`, and `liui_get_spec`.

## HTTP contract

- `GET /health`
- `GET /v1/components`
- `POST /v1/specs/validate`
- `POST /v1/specs`
- `GET /v1/specs/:id`

The API validates against both the versioned schema and runtime component registry. A valid spec can be submitted once per ID; duplicate IDs return 409. Invalid specs return 422. The request-body limit is 256 KB by default.

## Milestones

- M0: repository foundation, schema, registry and validation.
- M1: React renderer, components, state model and preview.
- M2: host-owned action registry, security tests and renderer hardening.
- M3: loopback HTTP API, MCP agent tools, typed client and integration documentation.
