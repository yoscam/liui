# M8 gap list

Status: updated 2026-12-22 after the `m7-liui-v2` first-pass runs. Not a commitment to build every item. The component set today is Stack, Grid, Card, Metric, Chart, Table, Button, Input, Select and Alert.

## What the later runs showed

The M6 baseline LIUI failures were invalid JSON and keys on the wrong level. `m7-liui-v2` states the node shape and asks for indented JSON. On that prompt, 24 first-pass LIUI outputs were valid indented JSON, and none put `title` or `description` on a layout node. Holdout was 3/3. Development was 2/3, with billing marked down for `80%` instead of `80 percent`. The six M6 tasks were 16/18 as a regression check. See `docs/results/qwen4-m7-liui-v2/README.md`.

One regression output still put `severity` on a Metric. The prompt already listed the Metric props. The remaining contract problem is that the model-facing catalog, the validator rules, and the error text are maintained separately.

## Gaps worth doing, in order

1. **Say the contract once.** Component definitions are the source for allowed props, required fields, limits and one legal example. The generated catalog and the validation errors should use that same text. The frozen M6 prompt pack stays unchanged. A later prompt version may quote the generated catalog. Chart `series` items are still only checked as objects; the validator does not yet require `dataKey`.

2. **Give Table and Grid a small-screen behavior.** In the repetition-1 review, tables lost columns at 390px. Grid only has a column count. A useful contract is narrow: a Table scrolls horizontally, or rows stack, and a Grid may drop to one column below a stated width. This needs a renderer change and one example, not a new component.

3. **Keep sample data in props, and document that.** Chart `data` and Table `rows` are inline. A binding from `data` to a Table or Chart was not a demonstrated failure.

## Do not build yet

- New components (tabs, checkbox, date picker, modal, chart types beyond bar and line). No benchmark task failed because the type was missing.
- A form-validation system. Alert already carries warnings.
- Empty, loading and error components. Alert is enough until a task requires a state Alert cannot show.
- A theme or density system as an M8 feature. That belongs with M9. Human ratings are still skipped.

## How to accept an M8 change

A change is in scope only if a repeated benchmark failure needs it, the contract stays model-independent, and the six M6 tasks still validate. Re-run the LIUI track after a contract change that can reject a previously valid spec. Do not treat the M6 numbers as the new score.
