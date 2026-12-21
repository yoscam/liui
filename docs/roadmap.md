# LIUI Product and Engineering Roadmap

This document is the planning source of truth for work beyond the completed foundation. Milestones describe intended outcomes, not promises to ship every proposed capability. Scope may be adjusted based on evidence from earlier milestones.

## Product direction

LIUI is a model-independent declarative UI layer for AI agents and interactive applications. Its primary workflow is hybrid: a constrained machine-readable specification, supported by human-readable authoring guidance and documentation. The project targets both local-first and hosted deployment, while keeping generated content as data and keeping executable actions under host control.

## Completed milestones

| Milestone | Outcome | Status |
|---|---|---|
| M0 | Repository foundation, versioned schema, component registry and validation | Complete |
| M1 | React renderer, components, state model and Studio preview | Complete |
| M2 | Host-owned action registry, security tests and renderer hardening | Complete |
| M3 | Loopback HTTP API, MCP tools, typed client and integration documentation | Complete |
| M4 | Persistent spec store and agent-to-Studio discovery/preview workflow | Complete |
| M5 | Validation hardening, component property contracts, browser-origin protections and persistence limits | Complete |

## Planned milestones

### M6 — Evaluation and benchmarking

**Status:** Baseline run complete (2026-12-21); acceptance criteria met. The six-task corpus, deterministic evaluator, frozen Qwen4 prompt/runbook, task-level reporting, human-rating validation and scripted local-run tooling are implemented, and the first 54-generation pilot is published in [docs/results/qwen4-m6-v1](results/qwen4-m6-v1/README.md). Dependencies are locked with a committed `pnpm-lock.yaml`, exact pnpm version enforcement and frozen-lockfile CI.

Open items (none block the acceptance criteria):
- Human visual/interaction ratings of the baseline outputs are pending; the blinded review kit is ready.
- LIUI prompt variants and repair-loop evaluation moved to M7, because the baseline is first-pass only and its failures motivate them.
- Roughly 29% of the corpus's required checks (20 of 69) cannot be derived from the task prompts. Corpus fixes will be proposed separately so the baseline stays comparable. (Task set 1.1 replaced those checks and added a React build check; the published baseline keeps its task set 1.0 scores.)

**Goal:** Establish reproducible evidence for LIUI's central proposition: constrained declarative UI generation can be more efficient and reliable than generating conventional UI code directly.

Scope:
- Create a benchmark task set spanning dashboards, data tables, forms, settings, operational consoles and responsive layouts.
- Provide task descriptions, reference specifications, expected behaviors and evaluation rubrics. (Initial six-task corpus implemented.)
- Compare at least three tracks: direct HTML generation, direct React generation, and LIUI JSON generation. Include prompt variants within the LIUI track. (Baseline uses one frozen prompt per track; LIUI prompt variants are evaluated in M7.)
- Build a repeatable harness for validating outputs, recording generation attempts and producing machine-readable results. (Implemented; local inference remains external.)
- Measure input/output token counts where provider metadata makes them available, first-pass validity, repair attempts, time-to-valid-spec, component coverage and task completion. (The baseline measures first-pass only; repair attempts are evaluated in M7.)
- Separate objective automated metrics from human visual/interaction ratings; do not treat schema validity as a proxy for visual quality.
- Document model, provider, decoding settings, prompt version, runtime version and hardware for every run.

Acceptance criteria:
- Benchmark tasks and scoring definitions are versioned in the repository.
- Reference outputs and automated validation are included.
- Results can be exported as JSON and summarized in Markdown.
- A run records enough environment metadata to make comparisons interpretable.
- Missing provider metrics are marked unavailable rather than estimated.
- CI runs deterministic validation of the benchmark assets and harness; model inference remains an optional local/hosted run, not a CI requirement.

Out of scope initially:
- Claiming a universal performance win from a small model/task sample.
- Fully automated visual-quality scoring without human calibration.
- Requiring access to a paid cloud model.

### M7 — Prompt engineering and model guidance

**Goal:** Make it easier for different models to produce correct, useful LIUI specifications with minimal prompt overhead.

Scope:
- Version the base system/developer guidance and concise component reference.
- Add few-shot examples selected by task category.
- Define prompt strategies for planning, component selection, validation, repair and graceful fallback.
- Compare compact catalog descriptions with expanded documentation.
- Test model-specific guidance as optional profiles, not assumptions embedded in the core specification.
- Use M6 results to select prompts and evaluate regressions. The M6 baseline's LIUI failures (bracket-nesting errors in single-line JSON, and keys placed on the wrong level between a node and its `props`) are the first targets.
- Evaluate LIUI prompt variants and the repair loop against the baseline. Develop variants on separate dev tasks and confirm on held-out tasks, keeping the six M6 tasks as the regression set.

Acceptance criteria:
- Prompt assets are versioned and independently testable.
- Each prompt variant declares intended use and compatibility assumptions.
- Benchmark results identify the prompt/model/version combination.
- Prompt changes are evaluated against a fixed regression task set.
- Core LIUI schema and runtime remain model-independent.

### M8 — Component system v2

**Goal:** Expand expressive power while keeping component contracts predictable for models, hosts and users.

Scope:
- Review benchmark failures and identify the highest-value component and layout gaps.
- Define a consistent component contract format: props, types, required fields, constraints, defaults, accessibility expectations and examples.
- Improve layout primitives and responsive behavior where supported by evidence.
- Clarify state, data binding, empty/loading/error states and interaction semantics.
- Define extension boundaries for optional components without weakening the core allowlist or validation model.
- Establish component and specification compatibility/versioning rules.

Acceptance criteria:
- Component metadata is the single discoverable source for validation and agent-facing documentation wherever practical.
- Every core component has contract tests and at least one representative example.
- Invalid properties fail predictably with actionable errors.
- Existing v1.0 specifications retain documented compatibility or have an explicit migration path.
- No model-generated executable code is introduced.

### M9 — Visual quality and regression

**Goal:** Verify the rendered interface, not just the JSON structure, and improve consistency across examples and screen sizes.

Scope:
- Define a small design system for spacing, typography, colors, density and responsive behavior.
- Add richer end-to-end examples based on benchmark tasks.
- Capture real screenshots from the running Studio/renderer; retain SVG illustrations only when clearly labeled as illustrations.
- Add screenshot-based regression tests for stable representative views.
- Define viewport sizes, font/rendering environment and acceptable visual-diff thresholds.
- Add accessibility checks for supported components and interactions.

Acceptance criteria:
- At least three reference examples are captured from the actual renderer.
- Screenshot tests run reproducibly in CI or a documented local workflow.
- Visual baselines are reviewed when intentionally changed.
- Accessibility checks cover the core component set.
- Visual quality remains separately reported from schema validity.

### M10 — Deployment and extensibility

**Goal:** Define a safe path from local-first use to controlled hosted deployments and third-party extensions.

Scope:
- Design an authenticated gateway before exposing any API beyond loopback.
- Specify identity, authorization, tenant isolation, quotas, persistence boundaries, auditability and operational monitoring.
- Review threat model for browser origins, cross-tenant access, untrusted specs, actions, storage and resource exhaustion.
- Define a supported extension API and trust model for third-party components.
- Define package/API compatibility, versioning and migration policy.
- Document local, single-user hosted and multi-tenant deployment profiles separately.

Acceptance criteria:
- A reviewed threat model and deployment architecture exist before public hosting is enabled.
- Hosted endpoints require authentication and enforce authorization server-side.
- Tenant isolation and resource limits have automated tests.
- Extensions cannot bypass validation or execute arbitrary model-provided code.
- Operational setup, backup/recovery and upgrade procedures are documented.

## Dependencies and sequencing

```text
M0–M5 (completed)
       |
       v
M6 Evaluation & Benchmarking
       |
       +-----------> M7 Prompt Engineering
       |
       +-----------> M8 Component System v2
                         |
                         v
                  M9 Visual Quality
                         |
                         v
                  M10 Deployment & Extensibility
```

M7 and M8 may proceed in parallel after the first useful M6 baseline. M9 should use the component contracts and benchmark tasks established earlier. M10 is a separate security and product-readiness track; hosted exposure must not be enabled merely because the local API works.

## Cross-cutting principles

1. **Data, not code:** generated specifications remain constrained data. No model-generated JavaScript, HTML execution, imports or event-handler source.
2. **Host-owned capabilities:** actions and external integrations are registered and authorized by the embedding host.
3. **Model independence:** model-specific prompts are profiles around a stable core contract.
4. **Evidence before expansion:** use benchmark results to prioritize components, prompts and runtime changes.
5. **Local-first security:** loopback-only remains the default. Hosted deployment requires a separately reviewed security boundary.
6. **Honest measurement:** record methodology and limitations; distinguish automated correctness from human judgment.

## How to update this roadmap

When a milestone starts, add its implementation plan and acceptance checklist to the relevant development documentation or milestone issue/PR. Mark a milestone complete only after its acceptance criteria and required CI checks are satisfied. Update this roadmap in the same change that updates milestone status.
