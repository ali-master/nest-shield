# Collection, alerting, management and operational limits

Read this when the request involves management APIs, notifications, performance, clustering or automated responses. These surfaces exist in source, but presence of a configuration interface or endpoint is not a production guarantee.

## Data collection

`DataCollectorService` supports `configure`, `registerDataSource`, `collectData(sourceId, rawData)`, `getDataSourceStats`, `getQualityMetrics`, `getAllDataSources`, `removeDataSource`, and `getSystemStats`. A source includes `id`, `name`, `type` (`metrics`, `logs`, `traces`, `custom`), `config`, `enabled`, optional sampling rate, filters and transformations.

Filters support `equals`, `contains`, `regex`, `range`, `exists`, optional `negate`; transformations support `normalize`, `aggregate`, `derive`, `enrich`. Derive expressions use the bounded expression evaluator. Enrichment/custom validation include incomplete paths: inspect the chosen operation before claiming external lookup or validation occurs.

`collectData()` processes caller-supplied data, buffers it and emits quality/collection events; it does not fetch Prometheus endpoints or tail log files merely because source.config contains endpoints/paths. Unknown/disabled sources return 0. The advanced service registers `metrics` and `logs`, then calls `collectData("runtime", data)` without registering runtime: no runtime buffering occurs by default, although it still passes the original data to detection.

Flush emits `data.batch.ready` and clears that buffer; a consumer must store/process the batch. Configuring retention/compression is not proof of durable archives. Registered sources create flush timers; `removeDataSource()` clears its timer. Nest shutdown clears collector flush timers, the cluster interval and the advanced service's event subscriptions. Standalone owners must call their lifecycle hooks too. Do not create unbounded source IDs or duplicate source registrations.

## Alerting

`AlertingService` offers:

- `configure(partial)`, `processAnomaly(anomaly): Promise<IAnomalyAlert | null>`.
- `addAlertRule(rule)`, `addSuppressionRule(rule)`.
- `acknowledgeAlert(id, actor)`, `resolveAlert(id)`.
- `getActiveAlerts()`, `getAlertHistory(limit?)`, `getAlertStatistics()`.

Processing checks enabled state, suppression, rate limits and matching rules, then creates an alert and schedules escalation. Supply a matching rule; an arbitrary anomaly is not necessarily an alert. Simple suppression conditions use bounded scalar expressions, not executable JavaScript. Alert-rule selection currently uses enabled and metadata severityThreshold/metricPatterns/anomalyTypes; its conditions aggregation array is not evaluated. Do not describe time-window rule aggregation as implemented. Nonempty notificationChannels selects the initial channels; otherwise the first escalation level supplies them. Escalation policy includes levels with delay, recipients, channels, stopEscalation, and repeat controls; inspect actual use before assuming every declared policy feature is scheduled.

LOG writes locally; WEBHOOK and SLACK send HTTP requests, EMAIL uses SMTP and SMS uses the Twilio message API. Enabled unsupported enum channels fail explicitly. Each recipient has a notification record, and SENT is recorded only after transport acceptance. See [notifications.md](notifications.md) for exact configuration, bounded timeout/retry behavior and safe validation with local receivers. Do not insert credentials into logs or public management responses.

State and timers are local memory; there is no durable alert queue or cluster-wide deduplication. Acknowledgement/resolution cancels pending escalation timers and in-flight attempts; shutdown stops new dispatch and aborts ongoing attempts. Escalation delays are cumulative and stopEscalation is honored. Already accepted messages cannot be recalled. Repeat policies and automatic acknowledgement remain unimplemented; do not promise them.

## Events

Use exact event names and inspect payloads at the emitter before writing handlers:

| Event | Producer / meaning |
|---|---|
| `anomaly.detection.completed` | Advanced service: detectorName, anomaliesCount, processingTime, dataPoints; this payload is a summary, not the anomaly array |
| `anomaly.alert.created` | Alerting: newly created alert |
| `detector.performance.recorded` | Performance monitor: per-detector observations |
| `detector.scaled.up`, `detector.scaled.down` | Logical instance-count change; no worker/process is created |
| `data.batch.ready` | Collector: batch id, sourceId, data, qualityMetrics, timestamp, size |
| `data.quality.anomaly` | Collector quality issue |
| `system.alert` | Advanced service's critical data-quality warning |

The module owns an EventEmitterModule configuration. Review event emitter ownership if the host already registers one. Event availability does not prove an authenticated external notification or persistent audit trail.

## Detector management and HTTP routes

`DetectorManagementService` is a capability-dispatch wrapper: registerDetector; stats; quality and batch scoring; retrain/feedback; seasonal patterns/prediction; baseline; static/adaptive thresholds; ensemble strategy, child enablement/weight/feedback/statistics; feature importance; statistical model inspection. Different concrete detectors support different subsets. Look at its checks and the target method before promising an operation.

Controllers are registered by AnomalyDetectionModule, and both route families are covered by real HTTP bootstrap tests. Their declared prefixes are:

- `api/anomaly-detection/management`: GET stats and stats/:detector; POST quality, score, retrain, feedback, predict (each /:detector); GET patterns/:detector and baseline/:detector; PUT baseline/:detector.
- `anomaly-detection/detectors`: GET stats; per-detector data-quality, batch-score, retrain, feedback, seasonal-patterns, predict, baseline, thresholds, adaptive-thresholds, ensemble-strategy, detector-performance, child-detector controls, ensemble-statistics, feature-importance and statistical-models.

These are not interchangeable route prefixes or payloads. For example, management quality/score accept the data array directly while detectors data-quality/batch-score use `{ data }`. The host's global prefix applies in addition; do not blindly prepend `/api` to a controller that already contains `api`.

Do not expose management publicly without host authentication/authorization, bounded body size and input validation. The controller's detector-name checks are not identity/permission checks. Current exception wrappers frequently convert capability/validation errors to 500; do not promise precise 400/404 semantics. Compile and make real requests for the specific capability being used; working management stats do not prove every detector supports every operation.

## Performance, scaling and persistence

`PerformanceMonitorService` records observations and keeps histories, trends, recommendations, system/individual performance and health summaries. Its `IAutoScalingConfig` includes metric thresholds, cooldowns and min/max instance counts. Scaling changes an in-memory number and emits events; it does not scale Kubernetes, spawn workers or distribute detector requests.

Advanced detection currently records CPU=0, accuracy=1 and false-positive/negative rates=0 without ground truth; daily reports include fixed accuracy/response-time values. Composite metrics also begin with estimates. Never present these fields as measured model quality. Collect labeled evaluation data and measure false positives/negatives externally before making quality claims.

Advanced clustering sync logs an attempt, backup logs intent rather than saving to local/S3/Azure/GCP, encryption key rotation is a stub, audit logs are ordinary logger output. Detector/model/history state is process-local. Redis quota storage in ShieldModule does not make these models distributed or durable. Reporting these limits is part of an accurate integration answer, not an invitation to invent a storage pipeline.
