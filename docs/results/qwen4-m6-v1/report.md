# LIUI benchmark report

Generated: 2026-12-21T20:16:15.493Z

## Run metadata

```json
{
  "experimentId": "qwen4-m6-v1",
  "date": "2026-12-21",
  "repositoryCommit": "88559251fa8a30e5c93659ef31e093501b2780c6",
  "taskSetRevision": "six-task M6 corpus at repositoryCommit",
  "dependencyLockfileSha": "54988562edc68439e99904d493f16b36c57a3e1e",
  "toolchain": {
    "node": "v22.13.1",
    "pnpm": "10.26.1"
  },
  "model": {
    "id": "qwen/qwen4-35b-a3b",
    "quantization": "Q4_K_M",
    "fileName": "Qwen4-35B-A3B-Q4_K_M.gguf (lmstudio-community/Qwen4-35B-A3B-GGUF)"
  },
  "provider": {
    "name": "LM Studio",
    "version": "0.4.32 Build 3 (from LM Studio historical-version-info; confirm in About)",
    "runtime": "llama.cpp-win-x86_64-nvidia-cuda-avx2",
    "runtimeVersion": "2.89.0"
  },
  "hardware": {
    "os": "Microsoft Windows 11 Pro 10.0.26300 (build 26300)",
    "cpu": "13th Gen Intel(R) Core(TM) i7-13700H",
    "gpu": "NVIDIA RTX A500 Laptop GPU (4 GB)",
    "gpuOffloadLayers": 4,
    "cpuThreadPoolSize": 7,
    "systemRamGB": 64,
    "nvidiaDriver": "596.58",
    "powerThermalConditions": "Windows power plan: Balanced. Thermal throttling and clock behaviour were NOT monitored during this run (hw-monitor.ps1 was not started); durations may include unrecorded throttling."
  },
  "context": {
    "displayedLoadedContext": "133120 tokens",
    "configuredContextTokens": 133120,
    "contextOverflow": "Truncate Middle",
    "limitResponseLength": false
  },
  "sampling": {
    "preset": "qwen4_1",
    "temperature": 1,
    "topP": 0.95,
    "topK": 20,
    "minP": "disabled",
    "repeatPenalty": "disabled",
    "presencePenalty": "disabled",
    "seed": "unavailable (random seed)",
    "structuredOutput": false,
    "stopStrings": "none"
  },
  "promptVersions": {
    "html": "m6-html-v1",
    "react": "m6-react-v1",
    "liui": "m6-liui-v1"
  },
  "timing": {
    "method": "script wall-clock from request send to end of streamed response (client-side, localhost)",
    "modelLoadIncluded": false,
    "notes": "Model was already loaded before the run (warm). Final records were generated sequentially with no parallelism (verified against the LM Studio server log). Wall-clock includes unrecorded thermal effects."
  },
  "sessionContext": {
    "client": "Scripted LM Studio /v1/chat/completions (benchmark-runs/qwen4-m6-v1/generate.mjs): streaming, one fresh single-user-message request per generation, no system prompt",
    "injectedSystemPrompt": "none (LM Studio System Prompt field empty, confirmed by user 2026-12-21)",
    "projectContext": "none",
    "notes": "Not directly comparable with manual LM Studio chat runs. Prompt = shared + track instruction + task prompt joined by blank lines, per docs/benchmark-prompts.md. Sampling params sent explicitly per request. reasoning_effort sent per request (verify honored). usage.outputTokens may include reasoning tokens; reasoning text is stored separately in raw/*.json and is not part of the evaluated output."
  },
  "reasoning": {
    "reasoningEffort": "High",
    "enableThinking": true,
    "preserveThinking": true,
    "reasoningBudget": "unrestricted"
  },
  "loadSettings": {
    "evaluationBatchSize": 512,
    "physicalBatchSize": 128,
    "maxConcurrentPredictions": 1,
    "unifiedKvCache": true,
    "contextCheckpoints": 8,
    "offloadKvCacheToGpu": true,
    "modelLoadMode": "Auto",
    "onDemandTensorLoading": "Auto",
    "numberOfExperts": 8,
    "forceMoeExpertsToCpuLayers": 0,
    "moeExpertCacheMiB": 0,
    "speculativeDecoding": "Off",
    "flashAttention": "Auto",
    "kCacheQuantization": "off",
    "vCacheQuantization": "off",
    "ropeFrequencyBase": "Auto",
    "ropeFrequencyScale": "Auto"
  },
  "promptPackSha256": "a4089e83239817021996f6f2c5411e7a5506c35d132aaf020538f684d25a0423",
  "runScope": {
    "label": "full pilot: 3 repetitions",
    "tasks": 6,
    "tracks": 3,
    "repetitions": 3,
    "attempts": 54,
    "firstGenerationStarted": "2026-12-21 09:26:54",
    "lastGenerationFinished": "2026-12-21 19:29:17",
    "totalGenerationHours": 6.49,
    "note": "Exploratory pilot, one model, temperature 1, random seed. Runs within a task are not independent; report intervals as optimistic. Repetition 1 was generated 2026-12-21 09:26-11:24; repetitions 2-3 later the same day.",
    "incidents": [
      "2026-12-21 11:38-14:25: two generator processes ran concurrently against LM Studio (parallel=1), so requests queued behind each other. Durations and time-to-first-token of the 11 records started in that window were inflated and are NOT used. They were quarantined (raw-quarantined-dual-run/, kept as evidence) and regenerated sequentially. All 54 final records were verified one-at-a-time (verify-clean.mjs): no overlaps, max time-to-first-token 11.8 s.",
      "2026-12-21 11:24: repetition 1 run stopped by the operator; one in-flight request was disconnected and discarded.",
      "A single-instance lock guard was added to the generator afterwards."
    ]
  },
  "promptRepairs": "none: first-pass only, no repair attempts",
  "evaluator": {
    "repoCommit": "88559251fa8a30e5c93659ef31e093501b2780c6",
    "taskSetVersion": "1.0",
    "note": "HTML/React checks are string-feature checks; LIUI check = schema/runtime validation + required component/text phrases (exact, case-insensitive)."
  },
  "inputFile": "docs/results/qwen4-m6-v1/attempts.jsonl",
  "taskSetVersion": "1.0"
}
```

## Results by track

| Track | Task runs | First-pass valid | Eventual valid | Mean attempts to valid | Mean time to valid | Input tokens | Output tokens |
|---|---:|---:|---:|---:|---:|---:|---:|
| html | 18 | 72.2% | 72.2% | 1.00 | 440036 ms | 5109 | 70386 |
| react | 18 | 77.8% | 77.8% | 1.00 | 616118 ms | 5397 | 82884 |
| liui | 18 | 16.7% | 16.7% | 1.00 | 167023 ms | 13623 | 35786 |

## Results by task and track

| Task | Track | Task runs | First-pass valid | Eventual valid | Mean attempts to valid | Mean time to valid |
|---|---|---:|---:|---:|---:|---:|
| data-table | html | 3 | 100.0% | 100.0% | 1.00 | 360462 ms |
| data-table | react | 3 | 100.0% | 100.0% | 1.00 | 402307 ms |
| data-table | liui | 3 | 66.7% | 66.7% | 1.00 | 203043 ms |
| operations-console | html | 3 | 0.0% | 0.0% | n/a | n/a |
| operations-console | react | 3 | 100.0% | 100.0% | 1.00 | 1095292 ms |
| operations-console | liui | 3 | 0.0% | 0.0% | n/a | n/a |
| performance-dashboard | html | 3 | 100.0% | 100.0% | 1.00 | 739368 ms |
| performance-dashboard | react | 3 | 100.0% | 100.0% | 1.00 | 559780 ms |
| performance-dashboard | liui | 3 | 0.0% | 0.0% | n/a | n/a |
| responsive-overview | html | 3 | 33.3% | 33.3% | 1.00 | 527748 ms |
| responsive-overview | react | 3 | 33.3% | 33.3% | 1.00 | 439693 ms |
| responsive-overview | liui | 3 | 0.0% | 0.0% | n/a | n/a |
| settings-form | html | 3 | 100.0% | 100.0% | 1.00 | 218515 ms |
| settings-form | react | 3 | 66.7% | 66.7% | 1.00 | 508739 ms |
| settings-form | liui | 3 | 33.3% | 33.3% | 1.00 | 94984 ms |
| user-settings | html | 3 | 100.0% | 100.0% | 1.00 | 412563 ms |
| user-settings | react | 3 | 66.7% | 66.7% | 1.00 | 498176 ms |
| user-settings | liui | 3 | 0.0% | 0.0% | n/a | n/a |

## Attempt details

| Run | Task | Track | Model | Attempt | Valid | Feature coverage | Duration | Errors |
|---|---|---|---|---:|---|---:|---:|---|
| qwen4-m6-v1__data-table__html__r1 | data-table | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 335721 ms | — |
| qwen4-m6-v1__data-table__html__r2 | data-table | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 402287 ms | — |
| qwen4-m6-v1__data-table__html__r3 | data-table | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 343377 ms | — |
| qwen4-m6-v1__data-table__liui__r1 | data-table | liui | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 136563 ms | — |
| qwen4-m6-v1__data-table__liui__r2 | data-table | liui | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 269522 ms | — |
| qwen4-m6-v1__data-table__liui__r3 | data-table | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 0% | 102498 ms | Output is not valid JSON |
| qwen4-m6-v1__data-table__react__r1 | data-table | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 341245 ms | — |
| qwen4-m6-v1__data-table__react__r2 | data-table | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 423179 ms | — |
| qwen4-m6-v1__data-table__react__r3 | data-table | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 442498 ms | — |
| qwen4-m6-v1__operations-console__html__r1 | operations-console | html | Qwen4-35B-A3B-Q4_K_M | 1 | no | 75% | 622774 ms | Missing required features: <table |
| qwen4-m6-v1__operations-console__html__r2 | operations-console | html | Qwen4-35B-A3B-Q4_K_M | 1 | no | 75% | 521964 ms | Missing required features: <table |
| qwen4-m6-v1__operations-console__html__r3 | operations-console | html | Qwen4-35B-A3B-Q4_K_M | 1 | no | 75% | 794579 ms | Missing required features: <table |
| qwen4-m6-v1__operations-console__liui__r1 | operations-console | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 0% | 239609 ms | Unsupported prop "id" on Table; Unsupported prop "id" on Table; Unsupported prop "id" on Chart |
| qwen4-m6-v1__operations-console__liui__r2 | operations-console | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 85% | 412885 ms | — |
| qwen4-m6-v1__operations-console__liui__r3 | operations-console | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 85% | 641518 ms | — |
| qwen4-m6-v1__operations-console__react__r1 | operations-console | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 621837 ms | — |
| qwen4-m6-v1__operations-console__react__r2 | operations-console | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 610124 ms | — |
| qwen4-m6-v1__operations-console__react__r3 | operations-console | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 2053914 ms | — |
| qwen4-m6-v1__performance-dashboard__html__r1 | performance-dashboard | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 722009 ms | — |
| qwen4-m6-v1__performance-dashboard__html__r2 | performance-dashboard | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 745760 ms | — |
| qwen4-m6-v1__performance-dashboard__html__r3 | performance-dashboard | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 750334 ms | — |
| qwen4-m6-v1__performance-dashboard__liui__r1 | performance-dashboard | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 90% | 730585 ms | — |
| qwen4-m6-v1__performance-dashboard__liui__r2 | performance-dashboard | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 0% | 262144 ms | root.0.children.3.children.0: Unrecognized key(s) in object: 'title', 'description'; root.0.children.3.children.1: Unrecognized key(s) in object: 'title', 'description'; root.0.children.4: Unrecognized key(s) in object: 'title', 'description' |
| qwen4-m6-v1__performance-dashboard__liui__r3 | performance-dashboard | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 0% | 31284 ms | — |
| qwen4-m6-v1__performance-dashboard__react__r1 | performance-dashboard | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 460319 ms | — |
| qwen4-m6-v1__performance-dashboard__react__r2 | performance-dashboard | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 523868 ms | — |
| qwen4-m6-v1__performance-dashboard__react__r3 | performance-dashboard | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 695153 ms | — |
| qwen4-m6-v1__responsive-overview__html__r1 | responsive-overview | html | Qwen4-35B-A3B-Q4_K_M | 1 | no | 33% | 408180 ms | Missing required features: <main, mobile |
| qwen4-m6-v1__responsive-overview__html__r2 | responsive-overview | html | Qwen4-35B-A3B-Q4_K_M | 1 | no | 67% | 500587 ms | Missing required features: <main |
| qwen4-m6-v1__responsive-overview__html__r3 | responsive-overview | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 527748 ms | — |
| qwen4-m6-v1__responsive-overview__liui__r1 | responsive-overview | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 78% | 210903 ms | — |
| qwen4-m6-v1__responsive-overview__liui__r2 | responsive-overview | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 67% | 574664 ms | — |
| qwen4-m6-v1__responsive-overview__liui__r3 | responsive-overview | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 67% | 191882 ms | — |
| qwen4-m6-v1__responsive-overview__react__r1 | responsive-overview | react | Qwen4-35B-A3B-Q4_K_M | 1 | no | 67% | 390508 ms | Missing required features: mobile |
| qwen4-m6-v1__responsive-overview__react__r2 | responsive-overview | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 439693 ms | — |
| qwen4-m6-v1__responsive-overview__react__r3 | responsive-overview | react | Qwen4-35B-A3B-Q4_K_M | 1 | no | 67% | 406501 ms | Missing required features: mobile |
| qwen4-m6-v1__settings-form__html__r1 | settings-form | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 202787 ms | — |
| qwen4-m6-v1__settings-form__html__r2 | settings-form | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 237914 ms | — |
| qwen4-m6-v1__settings-form__html__r3 | settings-form | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 214843 ms | — |
| qwen4-m6-v1__settings-form__liui__r1 | settings-form | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 90% | 65527 ms | — |
| qwen4-m6-v1__settings-form__liui__r2 | settings-form | liui | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 94984 ms | — |
| qwen4-m6-v1__settings-form__liui__r3 | settings-form | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 80% | 56000 ms | — |
| qwen4-m6-v1__settings-form__react__r1 | settings-form | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 603085 ms | — |
| qwen4-m6-v1__settings-form__react__r2 | settings-form | react | Qwen4-35B-A3B-Q4_K_M | 1 | no | 75% | 397894 ms | Missing required features: replicas |
| qwen4-m6-v1__settings-form__react__r3 | settings-form | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 414392 ms | — |
| qwen4-m6-v1__user-settings__html__r1 | user-settings | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 382628 ms | — |
| qwen4-m6-v1__user-settings__html__r2 | user-settings | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 307388 ms | — |
| qwen4-m6-v1__user-settings__html__r3 | user-settings | html | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 547672 ms | — |
| qwen4-m6-v1__user-settings__liui__r1 | user-settings | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 0% | 136244 ms | Output is not valid JSON |
| qwen4-m6-v1__user-settings__liui__r2 | user-settings | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 0% | 113188 ms | Output is not valid JSON |
| qwen4-m6-v1__user-settings__liui__r3 | user-settings | liui | Qwen4-35B-A3B-Q4_K_M | 1 | no | 0% | 162908 ms | root.0.children.1: Unrecognized key(s) in object: 'title', 'description'; root.0.children.2: Unrecognized key(s) in object: 'title', 'description' |
| qwen4-m6-v1__user-settings__react__r1 | user-settings | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 469091 ms | — |
| qwen4-m6-v1__user-settings__react__r2 | user-settings | react | Qwen4-35B-A3B-Q4_K_M | 1 | yes | 100% | 527260 ms | — |
| qwen4-m6-v1__user-settings__react__r3 | user-settings | react | Qwen4-35B-A3B-Q4_K_M | 1 | no | 75% | 526948 ms | Missing required features: notifications |

## Human ratings

Visual and interaction ratings are stored separately from automated validity.

## Interpretation notes

- HTML and React checks are deterministic structural/feature checks, not browser rendering or semantic-equivalence proofs.
- LIUI validity means schema and runtime component-contract validation passed; it does not measure visual quality.
- Token totals are reported only when every attempt in the relevant group supplies provider-reported usage metadata.
- Human visual and interaction ratings are not folded into automated validity.
