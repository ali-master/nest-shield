# Advanced observability

High priority.

## OpenTelemetry Metrics

Create `const observe = decisionMetrics(metrics.getMeter("shield"))` once after installing the OpenTelemetry provider. Call `observe(allowed, elapsedMs)` once per completed decision. Instruments shield.decisions and shield.duration carry one attribute, decision. Batching, flushing and transport belong to the host SDK.

## OpenTelemetry Logs

Use `logDecision(logger, context.active(), allowed, policyId)` inside an active span. The OpenTelemetry logger receives the original context, severity, policy and decision. Supply an SDK logger with an installed processor and use a stable policy ID. The helper does not forward the request body.
