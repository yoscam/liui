# M6 baseline pilot: Qwen4-35B-A3B on the six-task corpus

Experiment `qwen4-m6-v1`, run on 2026-12-21. First-pass generations only: no repair attempts, no prompt tuning.

This is an **exploratory pilot**: one model, six tasks, three repetitions, temperature 1, random seed. It establishes a reproducible baseline and shows where LIUI generation fails. It does **not** show that any format is better than another.

## Files

| File | Contents |
|---|---|
| `attempts.jsonl` | All 54 first-pass outputs with usage, timing and settings (the evaluator's input). |
| `run-metadata.json` | Model, runtime, hardware, sampling, load settings, prompt versions, run scope and incidents. |
| `report.md` | Official v1 evaluator report (generated from the two files above). |
| `checks-v2-output.txt`, `analysis/` | Post-hoc "checks v2" re-score (see below). |

Reasoning text (the model's thinking, stored separately from the evaluated answer) and per-generation raw files are kept locally and are not committed.

## Reproduce the numbers

```sh
pnpm benchmark:run -- --input docs/results/qwen4-m6-v1/attempts.jsonl --out /tmp/report --metadata docs/results/qwen4-m6-v1/run-metadata.json
node docs/results/qwen4-m6-v1/analysis/checks-v2.mjs /tmp/report
```

The first command is deterministic: it reproduces `report.md` exactly, apart from the timestamp. Generating new outputs needs a local model; see `docs/qwen4-benchmark-runbook.md` and `packages/benchmark/tools/`.

## Method

- **Tasks:** the six tasks in `packages/benchmark/tasks/`. **Tracks:** direct HTML, direct React, LIUI JSON. **Repetitions:** 3. Total: 54 generations.
- **Prompts:** frozen pack `docs/benchmark-prompts.md` (sha256 `a4089e83…0423`), versions `m6-html-v1`, `m6-react-v1`, `m6-liui-v1`. No system prompt.
- **Model and runtime:** `qwen/qwen4-35b-a3b`, Q4_K_M, LM Studio 0.4.32 with llama.cpp CUDA runtime 2.89.0. Context 133120. Reasoning effort High, thinking on. Temperature 1, top-p 0.95, top-k 20, random seed (not recorded by the runtime). One prediction at a time.
- **Generation:** scripted `/v1/chat/completions`, streaming, one fresh single-message request per generation. Track order rotated per task and repetition. Token counts are provider-reported. **Output tokens include reasoning tokens.**
- **Scoring (v1, official):**
  - LIUI: schema and runtime validation, plus required components and required phrases (case-insensitive substrings).
  - HTML and React: lowercase keyword and structure checks.
  - Failed attempts stay in the denominator.
- **Hardware:** i7-13700H, 64 GB RAM, RTX A500 4 GB (4 layers offloaded), Balanced power plan. **Thermal behaviour was not monitored.**

## Results

### First-pass validity

| Track | v1 (official) | 95% interval | v2 (post-hoc) | 95% interval |
|---|---:|---|---:|---|
| HTML | 13/18 | 49–88% | 17/18 | 74–99% |
| React | 14/18 | 55–91% | 17/18 | 74–99% |
| LIUI | 3/18 | 6–39% | 10/18 | 34–75% |

- LIUI is schema-valid in 12/18 runs (44–84%). The other validity failures are content checks.
- Intervals are Wilson intervals and treat the 18 runs as independent. They are not (three repetitions per task), so **treat them as optimistic.**
- v1 and v2 differ for 14 of 54 attempts.

### Per task (passes out of 3 repetitions, v1 | v2)

| Task | HTML | React | LIUI |
|---|---|---|---|
| data-table | 3 \| 3 | 3 \| 3 | 2 \| 2 |
| operations-console | 0 \| 3 | 3 \| 3 | 0 \| 2 |
| performance-dashboard | 3 \| 3 | 3 \| 3 | 0 \| 1 |
| responsive-overview | 1 \| 2 | 1 \| 2 | 0 \| 2 |
| settings-form | 3 \| 3 | 2 \| 3 | 1 \| 3 |
| user-settings | 3 \| 3 | 2 \| 3 | 0 \| 0 |

### Cost and time (all 18 attempts per track, valid or not)

| Track | Mean wall-clock | Mean input tokens | Mean output tokens (incl. reasoning) |
|---|---:|---:|---:|
| HTML | 476 s | 284 | 3,910 |
| React | 575 s | 300 | 4,605 |
| LIUI | 246 s | 757 | 1,988 |

LIUI generations are shorter and faster, but its prompt is about 2.5x larger because it carries the component contracts. The time-to-valid figures in `report.md` average only the runs that passed (13 HTML, 14 React, 3 LIUI) and are not comparable across tracks. Wall-clock includes unrecorded thermal effects.

## Findings

1. **Most LIUI v1 failures are content checks, not structure.** Of the 15 LIUI runs that failed v1, 8 failed only because a required phrase was missing, and 7 of those 8 pass under v2. A corpus audit found that **20 of 69 required checks cannot be derived from the task prompt** (for example the version `v2.8.1`, or the label `Active services`). That is a corpus defect, not a model failure.
2. **Six LIUI runs are real structural failures:**
   - 3 are invalid JSON. All 3 are bracket-nesting slips in deeply nested single-line JSON, where the model closes a `{` with a `]` or a `[` with a `}`.
   - 3 are schema errors where keys sit on the wrong level: `title`/`description` on a layout node instead of in `props`, or an `id` inside `props` on `Table` and `Chart`.
   - One more run (`performance-dashboard` r3) is schema-valid but too short and is missing required components.
   - `user-settings` fails in all 3 LIUI repetitions (v1 and v2), so it is a systematic weak spot rather than noise.
3. **HTML failures are partly check artefacts too.** `operations-console` HTML fails the `<table` check in 3/3 repetitions although the prompt never asks for a table. It passes under v2.
4. **Passing the checks does not mean the code builds.** When all 54 outputs were bundled for human review, 1 of the 18 React outputs (`settings-form` r1: two `export default` statements) failed to build, although it passes both v1 and v2. If "must build" were a requirement, React would be 13/18 (v1) and 16/18 (v2). The other 17 React outputs bundled. HTML outputs are displayed as generated and were not executed. The six LIUI failures above are the only other outputs that cannot be rendered.
5. **Repetitions disagree often.** In 6 of the 18 task and track cells the three repetitions have mixed v1 pass/fail outcomes (`data-table` LIUI, `responsive-overview` HTML and React, `settings-form` React and LIUI, `user-settings` React). Single runs are unreliable at temperature 1.

## Post-hoc "checks v2"

v2 re-scores the saved outputs with requirements derived **only from the task prompt wording**, the same concepts for all three tracks, and LIUI schema validity still deciding first. It was written after seeing the v1 outputs, so it is **not** an official score and is reported next to v1, never instead of it. The numbers in this report were produced with task set 1.0 and are unchanged. Task set 1.1 (see `packages/benchmark/README.md`) later replaced the checks that could not be derived from the prompts and added a React build check; re-scoring these same outputs with 1.1 is a different measurement and is not the baseline.

## Incident and verification

Between 11:38 and 14:25 two generator processes ran at once against LM Studio, which handles one prediction at a time. Requests queued behind each other, so durations and time-to-first-token of the 11 records started in that window were inflated (up to about 40 minutes of waiting). Those 11 records were set aside and **regenerated sequentially**. All 54 final records were then checked against the LM Studio server log:

- no two records overlap in time;
- each record matches exactly one logged request;
- the longest time-to-first-token is 11.8 s (ordinary prompt processing);
- no record started inside the incident window.

The generator now refuses to start if another instance owns the run directory.

## Limits of this evidence

- One model and quantization, six small tasks, three repetitions, temperature 1.
- Prompts for all tracks were written once and not tuned. LIUI's prompt is not necessarily better or worse than the other two.
- v1 checks are keyword and schema checks, not browser tests, and not visual quality. **Human visual and interaction ratings are not part of this report yet** (rating tooling exists in `packages/benchmark/tools/`).
- Seeds were random and not recorded, so single generations cannot be replayed.
- Do not read these numbers as a statement about LIUI versus HTML or React in general.

## What this implies for M7

- Evaluate the LIUI repair loop on real failures. The schema errors name the exact bad key and the JSON errors give a position.
- Test prompt variants that state the node-level versus `props` key rule explicitly, and test indented JSON against single-line JSON.
- Develop variants on separate dev tasks and confirm on held-out tasks, so the six baseline tasks stay a regression set.
