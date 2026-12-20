# Architecture

The model produces a versioned JSON UI specification. LIUI validates it and resolves component types through a local allowlisted registry. Studio renders validated nodes through the React component renderer.

LIUI does not host or invoke an LLM. The agent and model provider remain independent.

## Packages

- `@liui/schema`: versioned document shape and structural validation.
- `@liui/runtime`: component registry, runtime policy checks, state and host-owned actions.
- `@liui/components`: default component metadata and registry factory.
- `@liui/server`: loopback HTTP API, persistent spec store and MCP server.
- `@liui/client`: typed HTTP client.
- `apps/studio`: local authoring and preview UI.

## Agent-to-Studio flow

1. Cline asks MCP for the supported component catalog.
2. The model generates a JSON UI spec and submits it through `liui_validate_spec`.
3. After validation, Cline calls `liui_submit_spec`.
4. The API validates again and atomically persists the spec under `.liui/specs.json` by default.
5. Studio polls `GET /v1/specs` and displays new submissions in its Agent submissions selector.
6. Selecting Preview retrieves `GET /v1/specs/:id` and renders the validated document.

The MCP process and Studio share the HTTP API; neither reads the persistence file directly.

## Trust boundaries

Generated specifications are untrusted input. Validation must happen before storage and again before rendering or action dispatch. Strings must never be interpreted as code, HTML, module names, or implicit network requests. The API is loopback-only and has no CORS policy. Remote hosting requires a separate authenticated gateway and threat-model review.
