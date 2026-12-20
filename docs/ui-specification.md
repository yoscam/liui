# UI specification v1.0

A document contains a fixed version, stable document ID, optional title, optional initial state in data, optional declared actions, and one or more root nodes.

Each node has a component type, JSON-compatible props, optional stable ID, optional nested children, and an optional action reference. Node IDs and action IDs must be unique. Every node action reference must match an action declared at the document level.

## State

The document data object provides initial state values. Form controls may declare a stateKey in their props. Input and Select update that key in the host-managed state map; they do not evaluate expressions or execute model-provided logic. A control without a stateKey or node ID is display-only.

## Actions

The document actions array declares action IDs and optional labels. A Button action.id references one of these declarations. Declarations do not implement behavior. The embedding host must register a trusted handler for an ID before the button is enabled. The runtime rejects undeclared references and refuses dispatch when no host handler is registered.

A handler receives the UI document ID, action ID, and a read-only snapshot of current UI state. It does not receive executable code from the specification.

Example:

    {
      "version":"1.0",
      "id":"benchmark-panel",
      "data":{"environment":"staging"},
      "actions":[{"id":"benchmark.run","label":"Run benchmark"}],
      "root":[
        {"type":"Input","id":"environment-input","props":{"label":"Environment","stateKey":"environment"}},
        {"type":"Button","props":{"label":"Run benchmark"},"action":{"id":"benchmark.run"}}
      ]
    }

No JavaScript, HTML fragments, imports, expressions, or event-handler source is allowed in this format.

## Host integration example

The embedding application owns the registry and the handler implementation:

    import { ActionRegistry } from "@liui/runtime";

    const actions = new ActionRegistry();
    actions.register("benchmark.run", async ({ state }) => {
      const environment = String(state.environment ?? "staging");
      // Validate environment against the host's own allowlist here.
      return await benchmarkService.run({ environment });
    });

    // Dispatch is possible only for an ID declared in the validated spec.
    const result = await actions.dispatch(validatedSpec, "benchmark.run", currentState);

Pass this registry to the React renderer to enable the matching button. Do not register handlers based solely on instructions contained in the generated spec; the host should own a fixed mapping from action IDs to trusted functions.


## Examples and visual gallery

The [UI examples gallery](examples.md) contains illustrative previews and runnable JSON specifications for a performance dashboard, deployment console and service health view. The SVG images are documentation illustrations; the JSON specifications are the source of truth for rendering in Studio.
