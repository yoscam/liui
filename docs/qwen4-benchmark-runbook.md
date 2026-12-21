# Qwen4 local benchmark runbook

This runbook executes the M6 baseline against the six versioned tasks and three generation tracks. It is designed for the local LM Studio + Qwen4 setup, but the metadata format is provider-independent.

## 1. Experiment design

**Baseline:** one model/quantization, three tracks, six tasks, three independent repetitions.

- 6 tasks × 3 tracks × 3 repetitions = **54 first-pass generations**.
- Start every repetition in a fresh chat/session with no previous task context.
- Randomize or rotate track order between repetitions to reduce order/fatigue effects.
- Freeze the task files, prompt pack, `pnpm-lock.yaml` and repository commit for the entire run. Record the exact baseline commit SHA in run metadata.
- Do not change model settings or prompts midway. If a setting changes, start a new run label.
- Record first-pass output before attempting any repair. Repairs are optional for the first pilot; if used, use the shared repair prompt and retain all attempts.

The first pilot is for workflow validation and a baseline, not a statistically strong claim about model superiority. Three repetitions are a minimum exploratory sample.

## 2. Model and runtime record

The current known local setup is:

| Field | Baseline value |
|---|---|
| Model | Qwen4-35B-A3B |
| Quantization | Q4_K_M |
| Provider | LM Studio local server |
| LM Studio | 0.4.31 Build 1 |
| Runtime | llama.cpp CUDA, v2.86.1 |
| Loaded context | 128k (configured preference previously 131072) |
| GPU offload | 4 layers |
| CPU thread pool | 7 |
| GPU | RTX A500 Laptop GPU, 4 GB |
| System RAM | 64 GB |

Treat this as a starting record, not an assertion that every setting is still unchanged. Verify each value in LM Studio before the experiment. Also record the exact model file/revision, OS build, NVIDIA driver, temperature/power mode if practical, and whether the model was already loaded.

**Important:** do not change context length, GPU offload, CPU threads, quantization, temperature, top-p, top-k, repeat penalty or other decoding settings between tracks. Record the actual values, including defaults. If any setting is unknown, write `unknown`; do not guess. The repository now commits `pnpm-lock.yaml` and CI verifies it with a frozen install; do not run `pnpm update` or regenerate the lockfile during the baseline.

## 3. Prepare the workspace

From an updated local clone on the benchmark commit (the lockfile and exact package-manager version are committed; do not regenerate dependencies during the experiment):

```powershell
git checkout main
git pull origin main
pnpm install --frozen-lockfile
pnpm benchmark:check
pnpm --filter @liui/benchmark test
```

Create a separate working directory for raw outputs; do not commit personal run results unless you explicitly want them in the repository. Copy the metadata template and fill every `REPLACE`, `VERIFY` and `RECORD` field before generating outputs. The template is a checklist, not a validated measurement: do not leave placeholders in the final `run-metadata.json`.

```powershell
New-Item -ItemType Directory -Force .\benchmark-runs\qwen4-m6-v1\raw | Out-Null
Copy-Item .\packages\benchmark\fixtures\qwen4-run-metadata.template.json .\benchmark-runs\qwen4-m6-v1\run-metadata.json
```

Before generation, verify the six task IDs and prompt version names in `docs/benchmark-prompts.md`.

## 4. Run the generations

For every task × track × repetition:

1. Start a fresh LM Studio chat using the pinned Qwen4 model.
2. Apply the frozen decoding settings.
3. Assemble the prompt exactly as described in `docs/benchmark-prompts.md`: shared instruction + one track instruction + task prompt.
4. Start a stopwatch immediately before sending; stop when the complete response is available. Record generation duration in milliseconds. Keep model-load time separate.
5. Save the exact raw response to `raw/<task-id>__<track>__r<rep>.txt`.
6. Record provider-reported input/output tokens if the client exposes them. If not available, leave the fields out; never estimate from character counts.
7. Do not run repair until the first response has been saved and recorded.

Recommended run IDs: `qwen4-m6-v1__<task-id>__<track>__r<1|2|3>`.

### Fairness rules

- Same task prompt text, model, quantization, decoding settings and sampling seed where the UI exposes a seed.
- Track instructions are necessarily format-specific; keep them frozen.
- Do not provide HTML/React reference code or LIUI reference specs to the model.
- Do not add a component catalog excerpt to one track unless it is treated as a separately named prompt variant.
- Record whether the UI automatically injects a system prompt or other context. If using Cline, its system prompt and project context can materially change the experiment; do not mix Cline-generated attempts with direct LM Studio attempts in the same baseline group.
- Avoid parallel generations on this laptop. Run sequentially and note thermal throttling or background load.

## 5. Build the JSONL file

Create `qwen4-attempts.jsonl`, one JSON object per attempt. The `output` field must contain the exact response text, JSON-escaped as required by JSONL.

Example first-pass record:

```json
{"runId":"qwen4-m6-v1__performance-dashboard__liui__r1","taskId":"performance-dashboard","track":"liui","model":"Qwen4-35B-A3B-Q4_K_M","provider":"lm-studio","promptVersion":"m6-liui-v1","settings":{"lmStudio":"0.4.31","runtime":"llama.cpp CUDA 2.86.1","contextLength":131072,"gpuOffloadLayers":4,"cpuThreads":7,"temperature":"record actual value","topP":"record actual value","topK":"record actual value","repeatPenalty":"record actual value","seed":"record actual value or unavailable","quantization":"Q4_K_M","hardware":"RTX A500 Laptop GPU 4GB; 64GB RAM"},"attempt":1,"output":"{\"version\":\"1.0\",\"id\":\"example\",\"root\":[]}","durationMs":4200}
```

Use actual numeric settings where known. Replace placeholders before running; do not copy the example's output as a benchmark result. If the response includes token usage, add `"usage":{"inputTokens":123,"outputTokens":456}`.

If repairs are performed, append a second record with the same `runId`, `attempt:2`, the repaired output and the repair generation duration. Keep attempt 1 unchanged. Continue numbering contiguously.

## 6. Evaluate and export

Run from the repository root:

```powershell
pnpm benchmark:run -- --input .\benchmark-runs\qwen4-m6-v1\qwen4-attempts.jsonl --out .\benchmark-runs\qwen4-m6-v1\report --metadata .\benchmark-runs\qwen4-m6-v1\run-metadata.json
```

Start from `packages/benchmark/fixtures/qwen4-run-metadata.template.json`. It pre-fills the known Qwen4/LM Studio baseline fields and clearly marks values that must be verified. Before the run, capture exact repository and dependency identities:

```powershell
git rev-parse HEAD
git rev-parse HEAD:pnpm-lock.yaml
node --version
pnpm --version
```

The metadata JSON should include at least:
- `experimentId`, date, repository commit and task-set revision
- pnpm version (`10.26.1`), Node.js version, and lockfile SHA
- model file, quantization, provider/runtime versions
- OS, CPU, GPU, RAM and power/thermal conditions
- all decoding parameters and context settings
- prompt-pack version and any system prompt/context injection
- whether timings are manual wall-clock estimates or provider measurements

Review `report/report.md` and `report/results.json`. The evaluator's HTML/React checks are simple feature checks, not browser tests. LIUI passing means schema/runtime validation, not visual quality.

## 7. Human review (separate from automated scores)

After all generations are complete, render the artifacts in a consistent browser viewport (390×844 and 1440×900) and review without looking at the track/model labels where practical.

Rate each output separately from 1–5:

- **Visual quality:** hierarchy, spacing, typography, responsive behavior, density and visual consistency.
- **Interaction quality:** controls are understandable, states are represented, labels/accessibility basics, and actions are communicated honestly.

Use the same rubric and reviewer for all tracks. Record notes and do not combine these scores with schema validity or token metrics. LIUI specs can be previewed through LIUI Studio; HTML/React should be rendered in equivalent isolated preview shells. The current M6 evaluator accepts a separate human-ratings JSON file. Each entry requires `runId`, `taskId`, `track`, `visual` and `interaction`; both scores must be integers from 1 to 5. Optional `reviewer` and `notes` fields are supported. Ratings must match a recorded generation run. See `packages/benchmark/fixtures/example-human-ratings.json` for the exact structure.

## 8. Interpretation

Report per-task and per-track sample counts. Include first-pass validity, feature coverage, time and token metrics, plus human ratings separately. Keep failed attempts in the denominator. Do not claim that one format is universally better based on this pilot.

The next follow-up after the first baseline is to inspect failure patterns and decide whether M7 prompt variants or M8 component-contract changes are justified. Do not optimize prompts against the same six tasks and then report those same tasks as an unbiased holdout.
