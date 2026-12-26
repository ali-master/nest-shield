# 3.7.0 · Observability & Diagnostics

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 243. Decision Waterfall

Wrap named stages with traceStages(stages, spans) for each request before protectWork. Start offsets and inclusive durations use milliseconds. Passed means the stage called next, even if downstream failed. A normal short circuit appears as blocked. Do not sum nested durations.

[Executable example](../../test/engine/waterfall.spec.ts)
