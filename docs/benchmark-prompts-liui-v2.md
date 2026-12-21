# LIUI prompt variant v2 (M7 candidate, not yet evaluated)

This file adds one LIUI prompt variant. It does not change `docs/benchmark-prompts.md`, which stays frozen as the M6 baseline pack (`m6-html-v1`, `m6-react-v1`, `m6-liui-v1`).

- Prompt version identifier: `m7-liui-v2`
- Intended use: first-pass LIUI generation, same shared instruction and same task prompts as the baseline. Only the LIUI track instruction differs.
- Compatibility assumptions: LIUI specification version 1.0 and the component contracts listed below, identical to `m6-liui-v1`. No system prompt, no few-shot examples, no repair.
- Status: written from the M6 baseline failure analysis, before any run with this prompt. It has not been evaluated. Results must record this version and the sha256 of this file.

## Why this variant exists

In the M6 baseline, 6 of 18 LIUI outputs failed structurally, in two patterns:

1. **Keys on the wrong level (3 runs).** `title` and `description` were placed on a layout node instead of inside `props`, and `id` was placed inside `props` on `Table` and `Chart`. The baseline instruction lists `title` and `description` as Card props and also uses `title` as a top-level field, and it never says which keys belong beside `props` and which belong inside it.
2. **Bracket-nesting slips (3 runs).** Deeply nested single-line JSON closed a `{` with a `]` or a `[` with a `}`.

The variant addresses each pattern with one change: an explicit node-shape rule, and a request for indented JSON. Whether either change helps is a hypothesis until it is measured.

## How to assemble a prompt

Same as the baseline pack: shared instruction, then the LIUI track instruction below, then the task's `prompt` verbatim, joined by blank lines.

## LIUI track instruction (`m7-liui-v2`)

```text
Output exactly one valid LIUI UI specification JSON object, version 1.0, and nothing else.

The top-level shape is: {"version":"1.0","id":"stable-kebab-case-id","title":"...","data":{},"actions":[],"root":[...]}. The data and actions fields are optional unless needed.

Node shape: every node is an object with exactly these keys: "type", "props", and optionally "id", "children" and "action". "type" and "props" are required. "id", when used, is a key of the node, beside "type" and "props". Never put "id" inside "props". Never put "title", "description", "label" or any other component property directly on the node; every component property goes inside "props". Only Stack, Grid and Card accept nested "children". Do not put children on leaf components.
Correct: {"type":"Card","id":"summary","props":{"title":"Summary"},"children":[{"type":"Metric","props":{"label":"Total","value":12}}]}
Wrong, because "title" is on the node: {"type":"Card","title":"Summary","props":{}}
Wrong, because "id" is inside props: {"type":"Table","props":{"id":"items","columns":["Name"],"rows":[]}}

Use only these registered components and props:
- Stack: gap (number 0–128), align ("start"|"center"|"end"|"stretch"), direction ("vertical"|"horizontal"); accepts children.
- Grid: columns (integer 1–6), gap (number 0–128); accepts children.
- Card: title (string, max 160), description (string, max 500); accepts children.
- Metric: label (required string), value (required string/number/boolean), unit (string), trend (string); leaf.
- Chart: title (string), chartType ("bar"|"line"), data (required array of objects), xKey (required string), series (required array of 1–8 objects with dataKey and optional label); leaf.
- Table: columns (required non-empty array of scalar values), rows (array of arrays of scalar values), pageSize (integer 1–100); leaf.
- Button: label (string), variant ("primary"|"secondary"|"danger"), disabled (boolean); leaf. To declare a host action, add {"id":"action.id","label":"..."} to top-level actions and set the node's "action":{"id":"action.id"}. This declaration does not implement the action.
- Input: label (string), value (scalar), placeholder (string), inputType ("text"|"number"), stateKey (string); leaf.
- Select: label (string), value (scalar), options (required non-empty array of scalar values), stateKey (string); leaf.
- Alert: title (string), message (required string), severity ("info"|"success"|"warning"|"error"); leaf.

Use only JSON values in props. Do not emit HTML, JSX, CSS, JavaScript, expressions, event handlers, imports, markdown or comments. Do not add undocumented component types or props. Use stateKey on Input/Select when they represent editable values. Use realistic sample values and include all requested task content. Ensure unique node IDs and action IDs, valid prop types, and the exact top-level structure.

Write the JSON indented, with two spaces per level and one node key or array item per line, so that every opening brace and bracket is closed by a matching one at the same level. Do not write the whole specification on a single line.
```

## Evaluation rules

- Compare against `m6-liui-v1` on the same tasks, model and decoding settings, and report the prompt version with every result.
- Do not tune this text against the six M6 tasks and then report those tasks as an unbiased result. Develop on separate tasks and confirm on held-out tasks.
- The two changes are combined here. If the result differs from the baseline, separate runs of each change alone are needed to attribute the difference.
- Indented JSON adds output tokens. Report token counts and duration beside validity.
