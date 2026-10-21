# Service and module integration

## Basic service: explicit initialization

The root export is the basic service, not the advanced orchestrator. It has no constructor dependencies and can be registered as an application provider or constructed for an explicit analysis job.

```typescript
import {
  AnomalyDetectionService,
  type IAnomalyData,
} from "@usex/nest-shield";

export async function createAnalyzer(history: IAnomalyData[]) {
  const analyzer = new AnomalyDetectionService();
  await analyzer.initialize({
    enabled: true,
    detectorType: "Z-Score Detector",
    threshold: 3,
    windowSize: 100,
    minDataPoints: 20,
    historicalData: history.map((point) => ({ ...point, type: "gauge" as const })),
  });
  if (!analyzer.getDetectorInfo()?.isReady) {
    throw new Error("Analyzer is not trained");
  }
  return analyzer;
}
```

Public methods:

| Operation | Basic service method |
|---|---|
| Initialize/train | `initialize(config)`, `trainDetector(history)` |
| Score | `detectAnomalies(data, context?)`, `detectSingleDataPoint(point, context?)` |
| Choose/inspect | `switchDetector(displayName)`, `getAvailableDetectors()`, `getActiveDetectorName()`, `getDetectorInfo(name?)` |
| Local history | `getRecentAnomalies(limit?)`, `getHistoricalData(source?, limit?)`, `getAnomalyStatistics()`, `analyzeAnomalies()` |
| Reset | `resetDetector()`, `clearHistory()` |
| Metrics integration hook | `integrateWithMetrics(collector)` currently logs only; it does not subscribe or feed telemetry |

The root configuration's `historicalData` requires a metrics type (`counter`, `gauge`, `histogram`, `summary`), unlike the detector sample's optional free-form `type`; the example explicitly supplies `gauge`.

Initialize once. A second `initialize()` logs and returns, so it is not a reconfiguration API. An unknown configured detector name retains the default composite; validate with `getAvailableDetectors()` rather than silently accepting a typo. `switchDetector()` returns false for an unknown display name, transfers config on success, but does not train the new detector. Detection catches errors and returns `[]`; inspect logs and readiness. History limits are 10000 points per source and 1000 recent anomalies; this is local memory, not durable shared storage.

## Advanced orchestrator: inspect before deploying

`AnomalyDetectionModule` is a plain Nest module, not `forRoot()` or `forRootAsync()`. It imports EventEmitterModule and ScheduleModule, creates the detector/service providers, and registers both management controllers. Services import EventEmitter2 as a runtime value; controllers inject DetectorManagementService through its symbol token. Bootstrap, both management route families, trained detection and actual webhook reception are tested on Express and Fastify. Packed consumers test module startup alongside Shield/Monitoring on Nest 10, 11 and 12.

Import the advanced service and AlertingService as runtime classes from `@usex/nest-shield/anomaly-detection` when using constructor injection. Both classes are exported Nest providers and alias the same instances as their symbol tokens. This distinguishes the advanced class from Shield's basic root service when both modules are installed.

The module also exports `DI_TOKENS.ANOMALY_DETECTION_SERVICE`, `ALERTING_SERVICE`, `DETECTOR_FACTORY`, and `DETECTOR_REGISTRY`. The basic Shield service uses the same legacy anomaly token: prefer the advanced class for consumer injection, or use `app.select(AnomalyDetectionModule).get(token, { strict: true })` for module-scoped diagnostics. Do not assume a root lookup of that shared token selects the intended subsystem.

`ANOMALY_DETECTION_EXPORTS` in the provider factory lists more tokens than the module exports. DataCollectorService and PerformanceMonitorService class exports in TypeScript do not automatically expose their Nest providers to importing modules. Helpers such as InjectAnomalyDetection live in `/core`, not root, and inject the legacy token; never annotate it with the wrong service type.

```typescript
import { Inject, Injectable, Module, type OnModuleInit } from "@nestjs/common";
import { AnomalyDetectionModule, DI_TOKENS } from "@usex/nest-shield";
import { AnomalyDetectionService, type IAnomalyDetector, type IAnomalyData } from "@usex/nest-shield/anomaly-detection";

@Injectable()
export class LatencyAnalyzer implements OnModuleInit {
  constructor(
    private readonly anomaly: AnomalyDetectionService,
    @Inject(DI_TOKENS.DETECTOR_REGISTRY) private readonly detectors: Map<string, IAnomalyDetector>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.anomaly.switchDetector("Z-Score Detector");
  }

  async train(history: IAnomalyData[]): Promise<void> {
    const detector = this.detectors.get("zscore");
    if (!detector?.train) throw new Error("Training unavailable");
    await detector.train(history);
  }

  async analyze(points: IAnomalyData[]) {
    return this.anomaly.detectAnomalies(points);
  }
}

@Module({ imports: [AnomalyDetectionModule], providers: [LatencyAnalyzer], exports: [LatencyAnalyzer] })
export class LatencyModule {}
```

Supply representative history through train before analyze; configure alert destinations and a matching rule separately. [Notification delivery](notifications.md) describes the working transports and acceptance semantics.

Actual advanced methods are `configure(partialExtendedConfig)`, `detectAnomalies(data, context?)`, `switchDetector(displayName): Promise<boolean>`, `getSystemStatus()`, `getDetectionReport(displayName?)`. It has no public `trainDetector()`; training must be managed on the actual selected detector. Its exported factory uses slug keys and returns shared instances; those instances correspond to the orchestrator's detectors except KNN, which the orchestrator does not register.

`configure()` shallow-merges the top level and selected sections, not arbitrary deep nested settings. Setting `detectorType` there does not switch `activeDetector`; use `switchDetector()`. It forwards only selected common options to the detector; do not assume extended fields all reach it. Default selection is composite, sensitivity=.8, threshold=2, windowSize=100, minDataPoints=10, learningPeriod=86400000. Initialization configures but does not train the active detector.

`IAnomalyDetectionConfigExtended` adds alerting, performance, dataCollection, clustering, backup and security to the base Shield config. Many settings describe incomplete facilities; see operations.md before proposing them as operational guarantees.

## Metrics anomaly service is a third API

`MetricsAnomalyDetectionService` is a metrics subsystem helper using a rolling-window aggregator. Its config uses `enabled` and nested `thresholds.zScoreThreshold`/`minimumDataPoints`, unlike detector `IDetectorConfig`. Its `detectAnomaly(metricName, value, labels, type, rollingWindowAggregator?)` returns a metrics anomaly or null; absent/insufficient aggregation yields null. The metrics anomaly score is the raw Z-score, not the normalized [0,1] score of `anomaly-detection`'s `IAnomaly`.

Use the metrics subsystem's types and `MetricsManagerService` accessors; do not mix its `IAnomalyData`/`IAnomalyDetectionConfig` with similarly named root or detector types. It does not create the advanced orchestration module or HTTP protection policies.
