# 3.7.0 · Observability & Diagnostics

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Collect stage timing

```js
import { protectWork, traceStages, profileStage } from "@usex/nest-shield"

const spans = [], costs = []
const chain = traceStages([{
  name: "quota",
  run: async (ctx, next) => {
    const allowed = await profileStage("quota", costs, async () => ctx.units <= 10)
    if (!allowed) throw new Error("Denied")
    return next()
  }
}], spans)
await protectWork({ units: 2 }, chain, async () => "ready")
if (spans.length !== 1 || costs.length !== 1) throw new Error("Incomplete trace")
```

## 243. Decision Waterfall

Wrap named stages with traceStages(stages, spans) for each request before protectWork. Start offsets and inclusive durations use milliseconds. Passed means the stage called next, even if downstream failed. A normal short circuit appears as blocked. Do not sum nested durations.

[Executable example](../../test/engine/waterfall.spec.ts)

## 244. Distributed Decision Explorer

Pass bounded, authorized service readers to findDecisions(readers, exactFilter, limit). Correlate by request id or filter by policy and outcome. Results are newest first. A failed reader fails the query so a partial view is never reported as complete.

[Executable example](../../test/engine/decision-search.spec.ts)

## 245. Policy Impact Analysis

Run current and candidate rules on identical samples and pass paired allow flags, pseudonymous user IDs and estimated integer values to policyImpact. It reports distinct affected users and net changes in denials and revenue. Use a single currency and representative traffic.

[Executable example](../../test/engine/impact.spec.ts)

## 246. False Positive Tracking

Use reviewDenials(records, reviews) with unique decision IDs and independent review labels. True means legitimate. Unreviewed denials contribute to blocked only. Compare false positives with reviewed counts by policy and account for sampling bias.

[Executable example](../../test/engine/false-positives.spec.ts)

## 247. SLO Burn Rate Protection

Call burnProtection(rule, objective, [short, long], threshold) with nonempty request counts. Each rate divides observed errors by the allowed error fraction. Only sustained burn across all windows lowers the returned limit. Recompute from the original rule each interval.

[Executable example](../../test/engine/burn-rate.spec.ts)

## 248. Runtime Overhead Profiler

Wrap a single check in profileStage(name, samples, work). Both success and failure record wall time, process CPU microseconds and signed heap-byte change. Concurrent requests and garbage collection affect these readings. Use isolated runs for comparisons.

[Executable example](../../test/engine/overhead.spec.ts)

## 249. Incident Replay

Pass health changes, policy revisions and decisions from one service to replayIncident. It sorts by event time, preserving input order for ties. Each frame snapshots the last revision and known unavailable dependencies. Missing telemetry remains unknown.

[Executable example](../../test/engine/incident-replay.spec.ts)

## 250. Automated Incident Reports

Serialize incidentReport(events) to JSON for review. It includes the timeline, observed request and denial counts, impacted services, active revisions and overlapping dependency outages. Correlation does not establish cause. Redact identifiers before sharing.

[Executable example](../../test/engine/incident-report.spec.ts)
