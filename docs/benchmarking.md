# LIUI generation benchmark

M6 provides a six-task, model-independent benchmark corpus and deterministic evaluator. The package is at `packages/benchmark`; input format and commands are documented in its README. The frozen baseline prompts are in [benchmark-prompts.md](benchmark-prompts.md), and the local Qwen4 procedure is in [qwen4-benchmark-runbook.md](qwen4-benchmark-runbook.md).

## Comparison tracks

1. **HTML:** generate a standalone HTML interface for the task.
2. **React:** generate a React component for the task.
3. **LIUI:** generate a version 1.0 LIUI JSON specification.

Use the same task wording and comparable model settings where possible. Do not give one track hidden implementation details that are unavailable to the others. Prompt variants should be named and versioned rather than silently edited between runs.

## What is measured

Automated measurements cover structural validity, required feature/component coverage, first-pass success, eventual success after repair attempts, attempts/time to a valid artifact, and provider-reported token usage. Human visual and interaction ratings remain separate.

Since task set 1.1, React outputs must also bundle with esbuild; a build failure makes the attempt invalid, while building does not prove the component renders or behaves correctly. Every required check is worded so that it can be derived from the task prompt.

The current HTML/React checks are intentionally basic. They are useful for catching obviously incomplete outputs, but do not replace browser execution, accessibility inspection or screenshot comparison. Likewise, a valid LIUI spec is not automatically a high-quality interface.

## Recommended experiment protocol

- Freeze task-set and prompt versions before a comparison. The initial baseline uses `m6-html-v1`, `m6-react-v1` and `m6-liui-v1`.
- Run each of the six tasks at least three times per model/track for a small pilot (54 first-pass generations); increase repetitions before drawing conclusions.
- Record model name and quantization, provider/runtime, decoding parameters, context length, prompt version, hardware, duration and token usage.
- Keep raw generated output and each repair attempt.
- Report per-task results and sample sizes alongside aggregate metrics.
- Separate cold-start and warm generation measurements when they materially differ.
- Review representative outputs manually in a browser/Studio before claiming a quality advantage.

## Local Qwen4 workflow

For LM Studio, record the exact GGUF/quantization and context/offload settings in each JSONL record's `settings`. The evaluator does not call LM Studio; generate outputs using fresh LM Studio sessions, retain raw responses, export them to JSONL, then run:

```powershell
pnpm benchmark:check
pnpm benchmark:run -- --input .\qwen4-attempts.jsonl --out .\results\qwen4
```

The fixture in `packages/benchmark/fixtures/example-attempts.jsonl` demonstrates the record format; it is a synthetic harness check, not a model benchmark result. The harness does not currently automate browser rendering or visual comparison.

## Results

The first baseline is the Qwen4-35B-A3B pilot in [docs/results/qwen4-m6-v1](results/qwen4-m6-v1/README.md): 54 first-pass generations (6 tasks x 3 tracks x 3 repetitions) with the frozen M6 prompts. It is an exploratory single-model pilot and does not show that any track is better than another.
