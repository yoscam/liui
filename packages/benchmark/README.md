# LIUI benchmark harness (M6)

This package provides a deterministic evaluation harness for comparing generated UI artifacts across **HTML**, **React**, and **LIUI JSON**. It does not call a model or require a paid API.

## Install and validate

From the repository root:

```bash
pnpm install
pnpm benchmark:check
pnpm --filter @liui/benchmark test
```

The task set lives in `packages/benchmark/tasks/`. Each versioned task contains a natural-language prompt, expected behaviors, lightweight automated checks, and reference outputs for all three tracks. The LIUI reference is validated against the actual runtime component registry.

## Record model attempts

Create a UTF-8 JSONL file with one record per generation attempt. Keep attempts separate; use an increasing `attempt` number for repairs. Example:

```json
{"taskId":"performance-dashboard","track":"liui","model":"qwen4-35b-a3b","provider":"lm-studio","promptVersion":"liui-v1","settings":{"temperature":0.2,"contextLength":131072},"attempt":1,"output":"{\\"version\\":\\"1.0\\",...}","durationMs":4200,"usage":{"inputTokens":1800,"outputTokens":420}}
```

Required fields: `taskId`, `track` (`html`, `react`, or `liui`), `model`, `provider`, `promptVersion`, `attempt`, `output`, and `durationMs`. Optional fields include decoding/hardware `settings`, timestamp, and provider-reported token usage. Do not estimate missing token counts.

Run the evaluator:

```bash
pnpm benchmark:run -- --input ./my-attempts.jsonl --out ./benchmark-results
```

It writes `results.json` and `report.md`. Output artifacts are not committed by default.

## Metrics and limitations

- **First-pass validity:** proportion of task/model/track runs whose first attempt passes the track checks.
- **Eventual validity:** proportion with any passing attempt.
- **Attempts to valid / time to valid:** attempts and cumulative generation duration through the first passing attempt; failed runs are excluded from the mean and remain visible in attempt details.
- **Feature coverage:** proportion of task-specific required markers/components present.
- **Token counts:** totals only when every attempt in the group includes provider-reported usage.
- **Human ratings:** visual and interaction ratings are intentionally separate from automated validity. The JSON report format reserves a separate field for future human review imports.

HTML/React checks are deliberately lightweight structural/feature checks. They do not prove semantic equivalence, accessibility, browser correctness or visual quality. LIUI validity proves schema and runtime component-contract acceptance, not that the interface is attractive or useful. Use M9 for screenshot/accessibility evaluation.

## Reproducibility checklist

For each run, retain model and exact quantization, provider/runtime version, prompt version, temperature/top-p/other decoding settings, context length, hardware, task-set revision, and whether output tokens/duration include retries. Local Qwen4 runs can record LM Studio and machine details in each record's `settings`. Compare like-for-like tasks and report sample size; do not generalize from this initial four-task corpus.
