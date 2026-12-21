# LIUI benchmark harness (M6)

A deterministic evaluator for generated UI artifacts across **HTML**, **React**, and **LIUI JSON**. It does not call a model or require a paid API.

## Validate

From the repository root: `pnpm install`, `pnpm benchmark:check`, and `pnpm --filter @liui/benchmark test`.

The six versioned tasks in `tasks/` include a prompt, expected behaviors, lightweight automated checks, and reference outputs for all three tracks. LIUI references are checked against the actual runtime registry.

## Attempt JSONL format

Use one record per generation attempt. `runId` identifies one task/model/track repetition; `attempt` starts at 1 and increments for repairs.

```json
{"runId":"qwen4-dashboard-01","taskId":"performance-dashboard","track":"liui","model":"qwen4-35b-a3b","provider":"lm-studio","promptVersion":"liui-v1","settings":{"temperature":0.2,"contextLength":131072},"attempt":1,"output":"{... raw generated JSON ...}","durationMs":4200,"usage":{"inputTokens":1800,"outputTokens":420}}
```

Required: `runId`, `taskId`, `track` (`html`, `react`, or `liui`), `model`, `provider`, `promptVersion`, `attempt`, `output`, and `durationMs`. Optional: decoding/hardware `settings`, timestamp and provider-reported token usage. Never estimate missing token counts.

## Run and export

```bash
pnpm benchmark:run -- --input ./my-attempts.jsonl --out ./benchmark-results --metadata ./run-metadata.json --ratings ./human-ratings.json
```

The optional metadata JSON object can record OS, CPU/GPU, RAM, LM Studio version, model quantization and runtime version. The optional ratings JSON array contains separate human ratings (visual and interaction integer scores 1–5). Each rating must reference an existing `runId`, `taskId` and `track` in the attempts file; duplicate ratings for the same run/reviewer are rejected. See `fixtures/example-human-ratings.json`. The evaluator writes `results.json` and `report.md`, including per-track and per-task/per-track aggregates. Reports include both per-track and per-task/per-track aggregates.

## Metrics and limitations

- **First-pass validity:** proportion of task repetitions whose first attempt passes the track checks.
- **Eventual validity:** proportion with any passing attempt.
- **Attempts/time to valid:** retries and cumulative generation duration through the first passing attempt; unsuccessful repetitions remain visible but are excluded from these means.
- **Feature coverage:** proportion of required markers/components present.
- **Token counts:** totals only when every attempt in the relevant group includes provider-reported usage.
- **Human ratings:** visual and interaction scores remain separate from automated validity.

HTML/React checks are lightweight structural/feature checks. They do not prove semantic equivalence, accessibility, browser correctness or visual quality. LIUI validity proves schema/runtime acceptance, not interface quality. M9 is intended to add screenshot/accessibility evaluation.

## Reproducibility

Retain exact model and quantization, provider/runtime version, prompt version, decoding parameters, context length, hardware, task-set revision, and whether duration/token counts include retries. Record local Qwen4/LM Studio settings in each record or run metadata. Compare like-for-like tasks and report sample sizes; do not generalize from this initial six-task corpus. See [the frozen prompt pack](../../docs/benchmark-prompts.md) and [Qwen4 runbook](../../docs/qwen4-benchmark-runbook.md) for the baseline experiment.