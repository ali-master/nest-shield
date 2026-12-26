# 3.7.0 · Observability & Diagnostics

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 243. Decision Waterfall

Wrap named stages with traceStages(stages, spans) for each request before protectWork. Start offsets and inclusive durations use milliseconds. Passed means the stage called next, even if downstream failed. A normal short circuit appears as blocked. Do not sum nested durations.

[Executable example](../../test/engine/waterfall.spec.ts)

## 244. Distributed Decision Explorer

Pass bounded, authorized service readers to findDecisions(readers, exactFilter, limit). Correlate by request id or filter by policy and outcome. Results are newest first. A failed reader fails the query so a partial view is never reported as complete.

[Executable example](../../test/engine/decision-search.spec.ts)
