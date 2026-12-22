# LIUI repair prompt variant v2 (M7 diagnostic)

This file adds one repair instruction. It does not change the frozen repair prompt in `docs/benchmark-prompts.md` (`m6-repair-v1`).

- Prompt version identifier: `m7-repair-v2`
- Intended use: one repair attempt (attempt 2) after a failed LIUI first pass. The first-pass record stays unchanged.
- What changed from `m6-repair-v1`: the repair turn restates the LIUI node shape and the registered component catalog from `m7-liui-v2`. The repair rules, placeholders and "return only the artifact" requirement are the same.
- Status: written after the `m6-repair-v1` run on the eight failed baseline LIUI records. Those six tasks are the regression set. A result on them is a diagnostic, not an unbiased score. Results must record this version and the sha256 of the instruction text.

## Why this variant exists

`m6-repair-v1` sends the failed artifact and the validation errors, and it does not repeat the component catalog. On that run, 2 of 7 completed repairs passed. The others introduced new schema errors: a `Heading` component and a top-level `features` key. One repaired dashboard also kept a boolean Metric value, which the catalog allows and which the runtime now accepts. This variant tests whether restating the catalog and the node shape during repair prevents those mistakes.

## Repair instruction (`m7-repair-v2`)

```text
Repair the artifact below so it satisfies the original task and the listed validation errors. Preserve the requested output format. Make the smallest complete correction; do not remove required features to evade an error. Return only the complete corrected artifact, with no explanation or Markdown fences.

The corrected artifact must be exactly one valid LIUI UI specification JSON object, version 1.0, and nothing else.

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

Original task:
[TASK_PROMPT]

Validation errors:
[VALIDATION_ERRORS]

Previous artifact:
[PREVIOUS_OUTPUT]
```

## Evaluation rules

- Compare with `m6-repair-v1` on the same failed first-pass records, model and decoding settings.
- Do not treat the six baseline tasks as an unbiased result for this prompt.
- Keep attempt 1 unchanged. Score attempt 2 with the same task set used to decide that attempt 1 failed.
