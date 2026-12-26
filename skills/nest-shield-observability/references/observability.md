# Signals and operational evidence

## Nest and engine instrumentation

Use the root `MetricsService` for instrumentation in the configured Nest application. Register a protected scrape handler explicitly if needed. `applyShieldSwagger` describes behavior and `getShieldCoverage` inspects coverage. Neither enforces a quota. Compare controller metadata with actual responses, including bypass routes and global defaults.

- Record one `decisionMetrics` observation per decision after installing the meter provider. Its elapsed time uses milliseconds. `observeExemplar` expects seconds for the histogram and a sampled span context for trace metadata.
- Pair `logDecision` with the host's logger processor. Keep trace IDs in exemplars or traces. Use `LabelBudget` on a fixed set of label names. Remove credentials, account IDs and query strings before recording. Record exporter acknowledgements with `ExportHealth`. Test an unavailable receiver separately.
- Differentiate Nest `ShieldAuditService` observations and persistent `AuditTrail` records. Define storage retention and reader authorization. For Grafana validate actual scrape series and units before importing dashboards.
- Use `requestPath` with a common clock domain and `incidentHistory` for time-ordered context. Compare trace parentage, deploy time and dependency health. Correlate alerts using `AlertCorrelation`. A missing span or high `likelyCauses` ranking does not establish causation.

## Impact

Feed `applyErrorBudget` the original rule and counts for one SLO window. Counting expected denials as errors creates a feedback loop. Use `trafficHeatmap` with route templates, `forecastCapacity` with monotonic samples and `estimateCosts` with explicit per-request assumptions. Bound access to any live inspector.

With **3.7.0 development** exports, place `traceStages` around named stages. Nested times are inclusive. `profileStage` reports process CPU and heap deltas that can include unrelated work. Search bounded readers with `findDecisions`. Compare the same samples in `policyImpact` and keep unreviewed denials separate in `reviewDenials`. Compare short and long windows with `burnProtection`. Reconstruct the event sequence using `replayIncident` and redact `incidentReport` before sharing.
