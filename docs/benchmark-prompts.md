# Benchmark prompt pack v1

This pack defines the track-specific instructions for the M6 task corpus. Keep the text below versioned: changing a prompt creates a new `promptVersion` and should not be mixed into an existing run.

## How to assemble a prompt

For each task JSON under `packages/benchmark/tasks/`:

1. Copy the **shared instruction** below.
2. Append exactly one **track instruction** (HTML, React or LIUI).
3. Append the task's `prompt` string verbatim.
4. Do not append the reference output, expected behaviors, automated checks or evaluator source.
5. Use a fresh conversation for every repetition. Do not carry context from another task or track.

Prompt version identifiers:
- `m6-html-v1`
- `m6-react-v1`
- `m6-liui-v1`

## Shared instruction

```text
You are generating a user interface from a product requirement.

Follow the task request exactly. Produce a complete, coherent interface with sensible hierarchy, readable labels, realistic sample values and appropriate empty/error/warning states where the task asks for them.

Do not invent backend services or claim that an action has been executed. Controls may be represented as UI affordances, but do not imply working persistence or network behavior unless the requested output format supports a declared action contract.

Return only the requested artifact. Do not include explanations, Markdown fences, commentary, or a summary. If a requirement is ambiguous, make a reasonable UI design choice without asking a question.
```

## HTML track instruction

```text
Output one complete, self-contained HTML5 document. Use semantic HTML and accessible labels. Include all styling in a single <style> element; do not use external libraries, fonts, images, scripts, network calls or build tools. Use responsive CSS that works at 390px mobile width and 1440px desktop width. Use native controls and meaningful sample data. Return only the HTML source.
```

## React track instruction

```text
Output one self-contained React component in a single JSX file. Use function components and semantic HTML. Include all styling in a CSS string or a clearly named CSS module block after the component; do not use external component libraries, charting packages, icons, fonts, images, network calls or build tools. Use responsive CSS that works at 390px mobile width and 1440px desktop width. Use realistic sample data. Return only JSX/JavaScript source; no Markdown fences.
```

## LIUI track instruction

```text
Output exactly one valid LIUI UI specification JSON object, version 1.0, and nothing else.

Use only the registered components: Stack, Grid, Card, Metric, Chart, Table, Button, Input, Select and Alert. Use only JSON values in props. Do not emit HTML, JSX, CSS, JavaScript, expressions, event handlers, imports, markdown or comments. Do not add undocumented component types or props. Use nested children for layout. For forms, use stateKey on Input/Select where appropriate. A Button may reference only an action declared in the top-level actions array; declaring an action does not implement it. Use realistic sample values and include all requested task content. Ensure unique IDs and valid component contracts.
```

The LIUI instruction intentionally provides the public component names and security constraints, not a hidden reference implementation. If the component catalog or specification is updated, create a new prompt version and record the exact commit used.

## Repair prompt (same for all tracks)

Only use this after recording the failed first output as attempt 1. Send the failed output and validation errors to the model with this instruction; do not silently replace the original.

```text
Repair the artifact below so it satisfies the original task and the listed validation errors. Preserve the requested output format. Make the smallest complete correction; do not remove required features to evade an error. Return only the complete corrected artifact, with no explanation or Markdown fences.

Original task:
[TASK_PROMPT]

Validation errors:
[VALIDATION_ERRORS]

Previous artifact:
[PREVIOUS_OUTPUT]
```

Each repair is a new attempt number under the same `runId`. Retain every raw response. Use the exact same repair instruction across tracks; the error list may differ because the output formats have different constraints.

## Prompt discipline

- Do not tune one track after seeing another track's output.
- Do not add few-shot examples in this baseline; few-shot prompting is a separate M7 experiment.
- Do not ask the model to self-critique unless that is explicitly a separate prompt variant.
- Do not truncate outputs to make them pass. Preserve raw output and record extraction/transport issues.
- If the model emits prose or fences, preserve it in the raw record; any manual extraction must be documented and must not be silently treated as model output.
