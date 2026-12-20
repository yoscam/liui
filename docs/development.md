# Development

## Requirements
- Node.js 20.18 or newer
- pnpm 9 or newer

## Setup
```bash
pnpm install
pnpm test
pnpm typecheck
pnpm dev:studio
```

The studio binds to `127.0.0.1`. At M0 it is a JSON editor and schema-validation shell; it does not yet render the component tree.

## Milestones
- M0: repository foundation, schema, registry, validation, starter studio shell.
- M1: React renderer, component implementations, state model, preview.
- M2: local API and optional MCP integration.