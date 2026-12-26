# Advanced observability

High priority.

## OpenTelemetry Metrics

Create `const observe = decisionMetrics(metrics.getMeter("shield"))` once after installing the OpenTelemetry provider. Call `observe(allowed, elapsedMs)` once per completed decision. Instruments shield.decisions and shield.duration carry one attribute, decision. Batching, flushing and transport belong to the host SDK.

## OpenTelemetry Logs

Use `logDecision(logger, context.active(), allowed, policyId)` inside an active span. The OpenTelemetry logger receives the original context, severity, policy and decision. Supply an SDK logger with an installed processor and use a stable policy ID. The helper does not forward the request body.

## Prometheus Exemplars

Pass an exemplar-enabled Prometheus histogram and `span.spanContext()` to `observeExemplar(histogram, seconds, spanContext)`. Use an OpenMetrics registry with exemplar support. Sampled spans add trace_id and span_id as exemplar metadata. Unsampled observations carry only the measurement. Use the histogram's configured units.

## High-Cardinality Protection

Share `new LabelBudget(100)` per instrument with a fixed set of label names. Pass `budget.labels(values)` to the collector. After 100 distinct tuples, unseen values map to a single reserved __overflow__ tuple. Known tuples remain stable until restart. Use only predefined label names and non-sensitive values.

## Distributed Request Timeline

Collect ServiceSpan records from each service in one clock domain. `requestPath(traceId, spans)` filters and orders observations and resolves callers by parent span ID. Missing parents produce an undefined caller. Duplicate span IDs and negative durations fail. Preserve raw timestamps when investigating clock skew.

## Incident Timeline

Call `incidentHistory(["api", "db"], startMs, endMs, events)` on a merged deployment and health feed. The inclusive window is sorted stably by epoch milliseconds with elapsedMs relative to the window start. Supply redacted summaries in detail. A nearby policy change alone cannot establish cause.

## Persistent Audit Log

Provide a file-backed SQLite connection to `new AuditTrail(db)`. Append an actor, action and JSON metadata after each decision or change. `search(actor, sinceMs, limit)` returns newest first, up to 1000 entries. Built-in field redaction applies. Restrict database access, define retention and avoid free-form secrets. This table is mutable by database administrators.

## Metric Exporter Health

Wrap a final batch attempt with `health.send(batch.length, sendAndReturnAcceptedCount)`. A rejected batch counts as fully dropped and rethrows. A partial receipt counts only the remainder. `snapshot()` reports cumulative failures, dropped samples, slow batches, in-flight samples and last elapsed milliseconds. Place retries inside the callback.
