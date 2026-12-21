# LIUI generation benchmark

M6 introduces a model-independent benchmark task corpus and evaluator. The package is at `packages/benchmark`; its detailed input format and commands are documented in that package's README.

## Comparison tracks

1. **HTML:** generate a standalone HTML interface for the task.
2. **React:** generate a React component for the task.
3. **LIUI:** generate a version 1.0 LIUI JSON specification.

Use the same task wording and comparable model settings where possible. Do not give one track hidden implementation details that are unavailable to the others. Prompt variants should be named and versioned rather than silently edited between runs.

## What is measured

Automated measurements cover structural validity, required feature/component coverage, first-pass success, eventual success after repair attempts, attempts/time to a valid artifact, and provider-reported token usage. Human visual and interaction ratings remain separate.

The current HTML/React checks are intentionally basic. They are useful for catching obviously incomplete outputs, but do not replace browser execution, accessibility inspection or screenshot comparison. Likewise, a valid LIUI spec is not automatically a high-quality interface.

## Recommended experiment protocol

- Freeze task-set and prompt versions before a comparison.
- Run each task at least three times per model/track for a small pilot; increase repetitions before drawing conclusions.
- Record model name and quantization, provider/runtime, decoding parameters, context length, prompt version, hardware, duration and token usage.
- Keep raw generated output and each repair attempt.
- Report per-task results and sample sizes alongside aggregate metrics.
- Separate cold-start and warm generation measurements when they materially differ.
- Review representative outputs manually in a browser/Studio before claiming a quality advantage.

## Local Qwen4 workflow

For LM Studio, record the exact GGUF/quantization and context/offload settings in each JSONL record's `settings`. The evaluator does not call LM Studio; generate outputs with your preferred client (Cline or a small script), export the raw responses to JSONL, then run:

```powershell
pnpm benchmark:check
pnpm benchmark:run -- --input .\qwen4-attempts.jsonl --out .\results\qwen4
```

The fixture in `packages/benchmark/fixtures/example-attempts.jsonl` demonstrates the record format; it is a synthetic harness check, not a model benchmark result.
