# Local Intelligent UI (LIUI)

A model-independent, local-first declarative UI runtime for AI coding agents and interactive applications.

LIUI lets an AI agent describe an interface using a constrained, versioned JSON specification. A local runtime validates that specification and renders it using an allowlisted component catalog. Interactions are routed through explicitly registered action IDs rather than generated JavaScript.

## Goals

- Generate useful interfaces with compact, structured model output.
- Work with different models and coding agents; Cline is an initial integration, not a runtime dependency.
- Support both standalone local applications and optional MCP integration.
- Keep execution local and minimize the trust placed in generated UI specifications.

## Security principles

- JSON-only UI specifications; no model-generated JavaScript or arbitrary HTML.
- Strict schema validation and component/action allowlists.
- Explicit, registered action handlers.
- Local service binds to `127.0.0.1` by default.
- Preview rendering is isolated from the MCP server.
- Enforce limits on payload size, nesting depth, and supported component properties.

## Planned architecture

- **Schema:** versioned JSON specification and validation.
- **Runtime:** spec interpretation, state handling, and rendering coordination.
- **Components:** allowlisted UI component catalog.
- **Studio:** standalone local interface for authoring and previewing specs.
- **Server:** local HTTP API.
- **MCP server:** optional tools and resources for agent workflows.
- **Client:** typed client for local API access.

## Initial component catalog

The first implementation is expected to include layout and display components (Stack, Grid, Card, Metric, Progress, Chart, Table), form controls (Input, Select, Checkbox), navigation (Tabs, Accordion), and feedback/actions (Button, Alert, Badge).

The catalog will be introduced incrementally; the validated schema and runtime remain the source of truth.

## Development status

LIUI is at the project-bootstrap stage. The architecture and initial implementation plan are being established; features listed above are planned, not yet claimed as implemented.

## Proposed technology

- TypeScript and pnpm workspaces
- React and Vite for the standalone studio
- JSON Schema and Zod for validation
- Tailwind CSS and Radix-based components
- Recharts for charts
- Vitest and Playwright for testing
- Official TypeScript MCP SDK for optional MCP support

## Roadmap

1. **Foundation:** monorepo, versioned spec, validation, component registry.
2. **Renderer:** initial components, state model, standalone preview.
3. **Agent integration:** local API, MCP tools/resources, Cline workflow.
4. **Data and actions:** data binding, registered actions, richer examples.
5. **Benchmarks:** compare JSON UI generation with HTML and React generation for token cost, correctness, iteration count, and rendering quality.

## Design constraints

LIUI does not host or invoke an LLM. The coding agent communicates with its configured model provider and separately uses LIUI to validate and preview generated UI specifications.

No database, authentication system, cloud service, or arbitrary code execution is required for the initial version.

## License

MIT.