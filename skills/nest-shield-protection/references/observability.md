# Metrics, monitoring, and operational boundaries

Use this reference for custom instrumentation, scrape endpoints, collector transports, analytics, administrative APIs, and monitoring deployment. These are separate concerns: enabling metrics does not publish a scrape route, and registering monitoring does not authenticate its APIs.

## Enable and consume Shield metrics

Configure `metrics` inside the existing `ShieldModule.forRoot` / `forRootAsync` registration. Shield shares the collector used by its protection services; do not register a second metrics module merely to expose a scrape endpoint.

```typescript
import { Controller, Get, Header, Module } from "@nestjs/common";
import { MetricsService, ShieldModule } from "@usex/nest-shield";

@Controller("internal")
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Get("metrics")
  @Header("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
  prometheus(): Promise<string> {
    return this.metrics.exportPrometheus();
  }
}

@Module({
  imports: [ShieldModule.forRoot({
    metrics: {
      enabled: true,
      type: "prometheus",
      prefix: "payments",
      labels: { service: "checkout" },
      buckets: [0.01, 0.05, 0.1, 0.5, 1, 5],
      percentiles: [0.5, 0.9, 0.99],
      maxBufferSize: 1000,
    },
  })],
  controllers: [MetricsController],
})
export class ObservabilityExampleModule {}
```

Apply the host application's authentication/network policy to `/internal/metrics`. If scraping must bypass quotas, explicitly exclude that path or use `@BypassShield()` after deciding how to protect access. Nest's host prefix/versioning can change the final URL.

`MetricsService` is available by class or `@InjectMetrics()` from `@usex/nest-shield/core`:

| Method | Actual behavior |
| --- | --- |
| `increment(name, value = 1, labels?)`, `decrement(...)` | Add/subtract observations; keep counters monotonic if using Prometheus counter queries |
| `gauge(name, value, labels?)` | Set the current value |
| `histogram(...)`, `summary(...)` | Record distribution observations |
| `startTimer(name, labels?)` | Returns a completion function recording elapsed **seconds** in a histogram; call it in `finally` |
| `getRollingStatistics(name, labels?)` | Rolling count/sum/average/min/max/stdDev/rate/trend and p50/p90/p95/p99 |
| `getPercentiles(name, labels?, [50, 90, 95, 99])` | Approximate percentile aggregator; arguments use **0–100**, unlike collector quantiles |
| `getTimeSeriesData(name, labels?, windowCount = 60)` | Aggregated windows |
| `exportPrometheus()` | Text; throws when export is unavailable |
| `exportJson()` / `getMetrics()` | Structured `{ timestamp, format: "json", metrics: [...] }`, or an error object |
| `exportMetrics("json" \| "prometheus" \| "openmetrics")` | Requested representation, or an error object; check result before writing an HTTP response |
| `isInitialized()`, `isEnhancedModeAvailable()`, `getHealth()`, `getConfiguration()`, `getCollector()` | Local status/configuration/collector access, not proof of remote delivery |
| `resetMetric(name, labels?)` | Clears rolling/percentile analytics for that key; does **not** erase the collector series or time-window history |
| `resetAllMetrics()` | Clears rolling/percentile analytics and resets a collector that supports `reset`; not all time-window history |
| `setAnomalyDetectionEnabled`, `isAnomalyDetectionEnabled`, `updateAnomalyDetectionConfig` | Controls the metrics manager's anomaly integration; not the advanced anomaly module's management API |

The manager prefixes names with `${prefix}_${name}` (default `nest_shield`) and merges global labels with observation labels. Verify actual exported names before writing queries, especially transport collectors that also prepend their configured prefix. Do not use request IDs, raw URLs, user IDs, or secrets as unbounded labels.

## Collector and exporter choices

The Shield metrics options are `enabled`, `type`, `prefix`, `labels`, `customCollector`, `exportInterval`, `buckets`, `percentiles`, `flushInterval`, `maxBufferSize`, and `collectorOptions`. `collectorOptions` supplies transport-specific settings; do not assume the presence of an option means every collector implements it. In particular, `exportInterval` does not itself expose an HTTP route or schedule arbitrary exports.

| Type | Implementation and limits |
| --- | --- |
| `prometheus` | In-process collector; pull the exported text using an application route |
| `json` | Uses the same in-process collector with JSON serialization |
| `openmetrics` | Uses the in-process collector; explicitly request `MetricsService.exportMetrics("openmetrics")` |
| `statsd` | UDP collector, default localhost:8125, configurable `host`, `port`, `globalTags`, `errorHandler` |
| `datadog` | Extends StatsD/DogStatsD UDP; adds `env`, `service`, `version`, distribution/event/service-check methods. `apiKey`, `appKey`, `site` fields do not implement an HTTPS Datadog transport |
| `cloudwatch` | AWS SDK `PutMetricData`, default region `us-east-1`, namespace `NestShield`; credentials use the SDK provider chain |
| `custom` | Requires a delegate implementing `increment`, `decrement`, `gauge`, `histogram`, `summary`; not automatically a readable/exportable collector |

CloudWatch accepts `region`, `namespace`, `batchSize`, `storageResolution` (1 or 60), and `dimensions` through `collectorOptions`. Flushes are serialized, failed batches are retained, and the bounded buffer discards its oldest pending item when full. The implementation truncates dimensions to ten and splits histogram observations at 150 values. This is in-memory buffering, not durable delivery or exactly-once reporting.

The StatsD implementation currently joins buffered lines with a literal `\\n`, clears its batch before UDP send, and does not requeue failures. Datadog inherits this path. Do not promise correct multi-metric ingestion or reliable delivery without testing an actual receiver and fixing the transport when required. Successful socket send is not ingestion acknowledgement.

The built-in `CustomMetricsCollector` delegates only the five write methods. It does not forward `getMetrics`, `connect`, `disconnect`, or `flush`; built-in exporters expect a readable collector. For custom delivery, manage its lifecycle and exposure explicitly rather than assuming the wrapper supplies them.

Built-in collector storage bounds series count and retained distribution samples with `maxBufferSize`; old series can be evicted. Histogram sum/count/buckets are cumulative for a retained series, while summary quantiles use retained samples. This does **not** bound every aggregator or every subsystem's label cardinality.

## Standalone MetricsModule and direct primitives

Use `MetricsModule` from `@usex/nest-shield/metrics` only when deliberately wiring a standalone collector/exporter/aggregator module. `MetricsModule.forRoot(config)` and `forRootAsync({ imports?, inject?, useFactory })` register global **symbol tokens**, not all classes as injectable providers. Async registration does not offer `useClass` / `useExisting`.

Inject with `DI_TOKENS` or the corresponding helpers from `@usex/nest-shield/core`:

- `METRICS_CONFIG`, `METRICS_COLLECTOR`, `METRICS_EXPORTER`, `OPENMETRICS_EXPORTER`.
- `TIME_WINDOW_AGGREGATOR`, `ROLLING_WINDOW_AGGREGATOR`, `PERCENTILE_AGGREGATOR`.
- `METRICS_COLLECTOR_FACTORY`, `METRICS_EXPORTER_FACTORY`.

For **both sync and async** registration, `METRICS_EXPORTER` selects Prometheus only when `type === "prometheus"`; every other type selects JSON. Selecting `type: "openmetrics"` is insufficient to change that token: use `OPENMETRICS_EXPORTER` or the explicit service export method. When disabled, sync registration omits collector/exporter providers; async registration exports them with `null` values. Do not inject a disabled sync token or dereference a disabled async collector.

Standalone transport collectors need `connect()` before delivery and `disconnect()` on shutdown; MetricsModule itself does not install MetricsService's lifecycle manager. Factory-created instances also remain the caller's lifecycle responsibility.

Direct public classes from `@usex/nest-shield/metrics` include `PrometheusCollector`, `StatsDCollector`, `DatadogCollector`, `CloudWatchCollector`, `CustomMetricsCollector`, `PrometheusExporter`, `JsonExporter`, and `OpenMetricsExporter`. Exporters expose `contentType` and asynchronous `export()`; JSON also exposes `exportJson()`. Use the exporter content type when serving its output.

Aggregators are also exported from `@usex/nest-shield/metrics/aggregators`:

| Class | Public operations and constraints |
| --- | --- |
| `TimeWindowAggregator` | `addMetric(IMetric)`, `getAggregatedMetrics`, `getTimeSeriesData`; fixed 60-second windows and 60 retained windows in the concrete class |
| `RollingWindowAggregator` | `addValue`, average/sum/count/min/max/percentile/rate/stdDev/trend/statistics, `clearKey`, `clear`, `getAllKeys`; fixed five-minute window in the concrete class; rate counts observations per second, not their sum |
| `PercentileAggregator` | `addValue`, `getPercentile`, `getPercentiles`, count/min/max, `reset`, `resetAll`; compressed sample sketch, not exact lifetime quantiles or a T-Digest |

The concrete time/rolling classes do not take constructor options even though internal factory typings suggest configurable windows. Do not advertise those factory arguments as effective tuning. Rolling/time aggregators can retain many observations and keys; constrain cardinality and measurement frequency externally. Empty analytics may return `null`, zero, or empty arrays depending on the method.

## Opt-in monitoring

Import one monitoring module alongside the application's existing `ShieldModule`:

```typescript
import { Module } from "@nestjs/common";
import { OptionalMonitoringModule, ShieldModule } from "@usex/nest-shield";

@Module({
  imports: [
    ShieldModule.forRoot({ metrics: { enabled: true, type: "prometheus" } }),
    OptionalMonitoringModule.forRoot({
      enableWebSocket: false,
      enableScheduler: true,
      enableSwagger: true,
    }),
  ],
})
export class MonitoringExampleModule {}
```

`MonitoringModule.forRoot()` enables the default features; `OptionalMonitoringModule` exposes the switches. Both reuse Shield's configured storage and services and require Shield in the same application. The `@usex/nest-shield/monitoring` entrypoint exports `MonitoringModule`; use the root export for `OptionalMonitoringModule`.

`forRootAsync` feature flags are **top-level registration-time fields**. Its factory creates `MONITORING_CONFIG`; it does not dynamically register/remove controllers, apply new sampling intervals, or mutate protection settings. `enableSwagger: false` does not remove the controllers or their static Swagger imports. `loadLazy()` / `getFeatureInfo()` perform capability checks; these do not make the package's required Nest peer dependencies optional to install.

### HTTP surface

Declared paths below are relative to the host's global prefix/versioning. They are not automatically bypassed by Shield.

| Base | Routes |
| --- | --- |
| `/api/shield/monitoring` | `GET metrics/system`, `GET metrics/system/history`, `POST metrics/collect` |
| Same | `GET health`, `GET health/services`, `GET health/services/:serviceName` |
| Same | `GET performance`, `GET performance/trends`, `GET dashboard`, `GET realtime` |
| Same | `GET alerts`, `GET alerts/active`, `GET alerts/stats`, `POST alerts`, `PUT alerts/:id/resolve` |
| Same | `GET config`, `PUT config` |
| `/api/shield/config` | GET/POST collection and GET/PUT/DELETE `:id` for `rate-limits`, `circuit-breakers`, `throttles`, `anomaly-detection` |
| Same | `GET/PUT global`, `GET export`, `POST import`, `GET validate`, `GET stats`, `GET templates/:type` |

These controllers have no built-in administrative authentication/authorization. Secure both reads and writes; apply real DTO validation in the host rather than treating Swagger descriptions or a bare `ValidationPipe` as complete validation. Some not-found paths throw ordinary errors rather than the advertised 404.

`ConfigurationService` persists JSON records through Shield storage and emits `config.changed` plus category-specific events. Its DTOs (`windowMs`, `maxRequests`, etc.) are **not** `IShieldConfig` (`duration`, `points`, etc.). Records do not hot-reload guard configuration, decorators, circuit state, or detector settings. Collection listing requires adapter `scan`; without it listings may be empty. Per-process caches do not provide cross-replica invalidation. The monitoring controller's own `PUT config` merely echoes input, and `GET config` returns a static description.

### Measurements, alerts, and WebSocket

- Scheduled system sampling runs every 30 seconds, service checks every 60 seconds. Monitoring history is process-local (up to 1000 samples); external system snapshots use a one-hour TTL. History APIs do not reconstruct all persisted samples after restart.
- CPU usage is process CPU consumed during the sample interval as a percentage of one core; memory reports OS totals plus separate process memory. Unsupported network counters are `null` with `available: false`.
- Basic monitoring alerts use hard-coded CPU >80%, memory >85%, response time >1000 ms, error rate >5% thresholds. This is distinct from advanced anomaly detection and its alert rules.
- Dashboard/performance adapters still expect some flat metric fields although JSON exports contain a `metrics` collection. Values can therefore fall back to zero; validate against raw exported series before relying on them for paging or capacity decisions.
- The Socket.IO namespace is `/monitoring`, with CORS origin from `DASHBOARD_URL` (default `http://localhost:3001`). CORS is not authorization; connection sends initial dashboard/configuration data.
- Subscribe using `subscribe` / `unsubscribe` and `{ channels: [...] }`. Channels are `systemMetrics`, `serviceHealth`, `alerts`, `configuration`, `performance`; performance broadcasts run every five seconds. Optional filters include `alertSeverity`, `metricTypes`, `services`.
- Request messages include `getDashboardData`, `getMetricsHistory`, `getServiceHealth`, `getActiveAlerts`, `getConfiguration`, `resolveAlert`; response events include `dashboardData`, `metricsHistory`, `serviceHealth`, `activeAlerts`, `configuration`, `alertResolved`, or `error`. The host must authorize mutation messages as well as HTTP writes.

## Expression rules and verification

Advanced anomaly alert/data rules use a bounded scalar expression evaluator, not JavaScript `eval`. It supports numeric arithmetic, comparisons, boolean operators, parentheses, strings/booleans/null, and explicit dotted scalar fields supplied by that rule's context. Equality is strict even for `==`. Limits are 2048 characters, 512 tokens, and bounded nesting. Calls, assignments, computed properties, prototype traversal, getters, object results, and unknown fields are rejected. Boolean expressions evaluate their operands; do not use `&&` as a guard for a missing field. Inspect the rule's context before choosing field names; do not assume every rule receives the same anomaly object.

For a change involving observability, verify: one known observation appears exactly once in the expected series; the selected format and content type parse correctly; disabled configuration behaves as documented; real transport receiver ingestion is demonstrated when claiming delivery; administrative HTTP and Socket.IO access is denied to unauthorized callers; configuration persistence is tested separately from live enforcement. Keep alerting, dashboards, and production-readiness claims bounded by those results.
