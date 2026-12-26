# Advanced observability

High priority.

## OpenTelemetry Metrics

Create `const observe = decisionMetrics(metrics.getMeter("shield"))` once after installing the OpenTelemetry provider. Call `observe(allowed, elapsedMs)` once per completed decision. Instruments shield.decisions and shield.duration carry one attribute, decision. Batching, flushing and transport belong to the host SDK.
