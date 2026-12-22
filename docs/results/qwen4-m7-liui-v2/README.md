# M7 LIUI prompt variant `m7-liui-v2`

First-pass LIUI generations with prompt `m7-liui-v2`, run on 2026-12-22. The frozen M6 baseline in `docs/results/qwen4-m6-v1/` is unchanged. These numbers do not replace that report.

Prompt file: `docs/benchmark-prompts-liui-v2.md`, sha256 `5294360dbad65ab40576fc3e595e9c2c40d139407732d65a9d779cc65c2196d2`. The shared instruction and the task prompts are the same ones used by the baseline pack. Only the LIUI track instruction differs: it states the node shape and asks for indented JSON.

## Scoring

- Task set 1.2.
- The runtime accepts a boolean Metric `value`, matching the published catalog. That validator change is required to reproduce these scores.
- A pass means the output is valid JSON, the runtime accepts the spec, and the task's required components and phrases are present.
- Human ratings are not part of this note.

The generator reused `benchmark-runs/qwen4-m6-v1/run-metadata.json`, so each `runId` still starts with `qwen4-m6-v1`. The prompt version on every record is `m7-liui-v2`. Model, sampling and hardware are the baseline settings: `qwen/qwen4-35b-a3b`, temperature 1, one generation at a time.

Raw outputs stay in the local run directories and are not committed:

| Run | Directory | Tasks | Repetitions |
|---|---|---|---|
| Regression, repetition 1 | `benchmark-runs/qwen4-m7-smoke` | the six M6 tasks | 1 |
| Regression, repetitions 2 and 3 | `benchmark-runs/qwen4-m7-v2-r2r3` | the six M6 tasks | 2 and 3 |
| Development | `benchmark-runs/qwen4-m7-dev-r1` | `incident-timeline`, `billing-usage`, `onboarding-checklist` | 1 |
| Holdout | `benchmark-runs/qwen4-m7-holdout-r1` | `alert-rule-form`, `team-access`, `release-comparison` | 1 |

The six M6 tasks were used to design this prompt. Their score is a regression check. The development and holdout tasks were not used to write the prompt. Holdout checks were reviewed before that run, and neither the prompt nor those checks was changed after the outputs were scored.

## Results

| Set | Pass | Schema-valid JSON | Notes |
|---|---:|---:|---|
| Six M6 tasks, 3 repetitions | 16/18 | 17/18 | Regression check |
| Development tasks, 1 repetition | 2/3 | 3/3 | |
| Holdout tasks, 1 repetition | 3/3 | 3/3 | |

All 24 outputs were indented JSON. None of the M6 baseline LIUI failures came back: no invalid JSON, and no `title` or `description` on a layout node.

### Six M6 tasks

| Task | r1 | r2 | r3 |
|---|---|---|---|
| performance-dashboard | pass | pass | fail: missing `exceed` |
| data-table | pass | pass | pass |
| settings-form | pass | pass | pass |
| operations-console | pass | fail: unsupported `severity` on Metric | pass |
| responsive-overview | pass | pass | pass |
| user-settings | pass | pass | pass |

The dashboard repetition 3 output is schema-valid. Its warning says "p95 latency is above target". The check requires the word `exceed`.

The operations-console repetition 2 output put `"severity": "warning"` on a Metric. That prop is not allowed on Metric.

### Development tasks

| Task | Result |
|---|---|
| incident-timeline | pass |
| billing-usage | fail: missing `80 percent` |
| onboarding-checklist | pass |

The billing output is schema-valid. Its warning says "Usage above 80% of quota". The check requires the words `80 percent`.

### Holdout tasks

| Task | Result |
|---|---|
| alert-rule-form | pass |
| team-access | pass |
| release-comparison | pass |

The holdout alerts include the on-call paging note, the last-administrator warning, and a statement that the newer release is a regression.

## Limits

- One model and quantization, temperature 1, random seed.
- Development and holdout scores are one repetition each.
- These checks are schema and phrase checks. They do not measure visual quality.
- This note does not compare LIUI with HTML or React.
- Repair was not used. Every score here is first-pass.
