# Architecture

The model produces a versioned JSON UI specification. LIUI validates it and resolves component types through a local allowlisted registry. A future renderer maps validated nodes to UI components.

LIUI does not host or invoke an LLM. The agent and model provider remain independent.

## Packages
- `@liui/schema`: versioned document shape and structural validation.
- `@liui/runtime`: component registry and runtime policy checks.
- `@liui/components`: default component metadata and registry factory.
- `apps/studio`: local authoring and validation shell.

Generated specifications are untrusted input. Validation must happen before rendering or action dispatch. Strings must never be interpreted as code, HTML, module names, or implicit network requests.

Next milestones add the React renderer, local HTTP API, explicit action registration, and optional MCP integration.