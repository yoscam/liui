# UI examples gallery

These examples show the kinds of interfaces that can be described with the current LIUI v1.0 component catalog. Each example includes an editable JSON specification and an illustrative SVG preview.

> **About the pictures:** the SVGs are documentation illustrations, not screenshots captured from a running browser. They are intended to communicate layout and visual intent. The JSON files are the runnable source of truth and can be opened in LIUI Studio.

## Performance dashboard

A compact performance overview composed from Grid, Card, Metric, Chart, Table and Alert components.

![Illustrative LIUI performance dashboard](images/performance-dashboard.svg)

- Specification: [examples/performance-dashboard.json](../examples/performance-dashboard.json)
- Components: `Grid`, `Card`, `Metric`, `Chart`, `Table`, `Alert`
- Good fit: benchmark summaries, service-level objectives and performance regression reports.

## Deployment console

A small form that demonstrates host-managed input state, fixed select options and a declared action.

![Illustrative LIUI deployment console](images/deployment-console.svg)

- Specification: [examples/deployment-console.json](../examples/deployment-console.json)
- Components: `Card`, `Stack`, `Input`, `Select`, `Button`, `Alert`
- Security detail: the action button stays disabled unless the embedding host registers a trusted handler for `deployment.start`. The UI specification cannot supply executable action code.

## Service health

An operations view combining an alert, key service metrics and a component status table.

![Illustrative LIUI service health view](images/service-health.svg)

- Specification: [examples/service-health.json](../examples/service-health.json)
- Components: `Alert`, `Grid`, `Card`, `Metric`, `Table`
- Good fit: infrastructure status, operational handoffs and incident snapshots.

## Run an example in Studio

1. Start the API and Studio as described in the [README](../README.md#quick-start).
2. Open one of the JSON files above and paste its contents into the Studio editor.
3. Check that the specification validates and inspect the live preview.
4. For agent-driven use, ask Cline to submit the specification through `liui_submit_spec`; it will appear under **Agent submissions**.

All values in these sample specifications are illustrative. They are not connected to live monitoring or deployment services. The examples demonstrate the current component set rather than promising components or behavior that have not yet been implemented.
