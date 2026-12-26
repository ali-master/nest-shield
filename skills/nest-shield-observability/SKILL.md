---
name: nest-shield-observability
description: "Instrument NestShield with OpenTelemetry, Prometheus exemplars, audit logs, coverage reports or SLOs. Use for missing telemetry, high cardinality, request timelines, capacity forecasts and incident investigation."
---

# NestShield Observability

## Follow one decision end to end

Identify whether the signal is a guard decision, a completed request, an exporter acknowledgement or a user-visible error. Track units, sampling, route template, policy revision, process, and the time basis. A guard decision can precede a response refund.

In 3.0.0 instrument the existing `ShieldModule` registration. Keep the application's OpenTelemetry provider, processors, readers and exporter lifecycle. Enable metrics explicitly. Keep dashboards, scrapes, audit records and monitoring APIs private. Produce a known allowed request and a denied request. Confirm them at the actual receiver as well as in process.

Use [Signals and operational evidence](references/observability.md) for the affected layer. Test label overflow, exporter failure, flushing and clean shutdown. Distinguish observed facts from incident hypotheses and state what evidence is missing.

## Check the contract

```ts
import assert from "node:assert/strict"
import { LabelBudget } from "@usex/nest-shield/standalone"

const labels = new LabelBudget(1)
labels.labels({ route: "orders" })
assert.equal(labels.labels({ route: "new" }).route, "__overflow__")
assert.equal(labels.labels({ route: "orders" }).route, "orders")
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
