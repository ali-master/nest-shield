---
name: nest-shield-anomaly-detection
description: Configure, train, test, or debug @usex/nest-shield anomaly detection in NestJS applications. Use for numeric metric outliers, Z-score/KNN/threshold/seasonal/statistical/Isolation Forest/composite detectors, detector registry and injection, anomaly history, data collection, alert rules and suppression, feedback, detector management APIs, or performance reports. Distinguish implemented detection from incomplete advanced-module integrations; do not assume an anomaly score blocks HTTP traffic.
---

# NestShield anomaly detection

Use this skill to implement a verified numeric-stream detector or diagnose an existing integration. Keep the current package's public exports and runtime behavior authoritative; similarly named services have different APIs.

## 1. Choose the integration surface

| Surface | Import | Purpose |
|---|---|---|
| Standalone detectors | `@usex/nest-shield/anomaly-detection` | Explicit configure → train → detect lifecycle; simplest independently testable path |
| Basic `AnomalyDetectionService` | `@usex/nest-shield` or `/services` | Initialize one detector, train, detect, and retain local history |
| Advanced `AnomalyDetectionService` | `/anomaly-detection` | Orchestrates alerting, collection, performance and management; training and destination configuration remain explicit |
| `MetricsAnomalyDetectionService` | `/metrics` | Rolling-aggregator Z-score checks with a different anomaly type and configuration |

`AnomalyDetectionModule` now boots with emitted Node.js decorator metadata on Express and Fastify. Its services use runtime EventEmitter2 imports and controllers use explicit DI tokens. Import the advanced service class from `/anomaly-detection` for unambiguous injection when Shield's basic service is also present; the class aliases the same advanced instance. See [integration.md](references/integration.md) for module setup and training. Experimental detector/model features still require independent validation.

This package supports Node.js and tested Nest 10–12; Bun is optional. Do not require Nest 12, `bun:test`, or an unexported deep import. Use the host application's supported package manager and existing Nest peers.

## 2. Define the stream and baseline

`IAnomalyData` requires `metricName: string`, `value: number`, and epoch-millisecond `timestamp: number`. Optional fields are `source`, `type`, `labels`, and `metadata`. Validate finite values, timestamps, batch size, ordering and source identity at the application's ingestion boundary. Do not pass unbounded arbitrary telemetry straight into model training.

Keep one detector per compatible metric/unit/tenant stream unless the chosen implementation explicitly groups it. Z-score and KNN hold one numeric baseline/training set; `metricName` and labels do not automatically isolate their models. Several other detectors group by `source`, not metric name.

Read [detectors.md](references/detectors.md) to choose an algorithm and its real controls. Start with Z-score or explicit thresholds when that matches the problem. Avoid defaulting to composite for production merely because its name sounds stronger: its child set includes experimental ML and randomized placeholder features.

## 3. Configure, train, and prove readiness

This complete example uses public exports and a non-constant baseline. Feeding samples to `detect()` alone does not train an unready detector.

```typescript
import {
  ZScoreDetector,
  type IAnomalyData,
  type IDetectorConfig,
} from "@usex/nest-shield/anomaly-detection";

export async function detectLatencySpike() {
  const detector = new ZScoreDetector();
  const config: IDetectorConfig = {
    enabled: true,
    sensitivity: 0.5,
    threshold: 3,
    windowSize: 100,
    minDataPoints: 20,
  };
  detector.configure(config);
  const now = Date.now();
  const baseline: IAnomalyData[] = Array.from({ length: 100 }, (_, i) => ({
    metricName: "api.latency_ms",
    source: "checkout-latency",
    value: 100 + (i % 5) - 2,
    timestamp: now - (100 - i) * 1000,
  }));
  await detector.train(baseline);
  if (!detector.isReady()) throw new Error("Latency detector is not ready");
  const normal = await detector.detect([
    { ...baseline[0]!, value: 100, timestamp: now },
  ]);
  const spike = await detector.detect([
    { ...baseline[0]!, value: 1000, timestamp: now + 1000 },
  ]);
  if (normal.length !== 0 || spike.length === 0) {
    throw new Error("Detector failed the normal/spike fixture");
  }
  return spike;
}
```

`configure()` accepts required `enabled`, `sensitivity`, `threshold`, `windowSize`, `minDataPoints`; optional controls include `learningPeriod`, seasonality, trend/correlation settings, business rules and `customParameters`. Their presence in the interface does not mean every detector uses them. Base `train()` rejects fewer than `minDataPoints`; individual algorithms can require more. `reset()` invalidates readiness; retrain and test before relying on results.

## 4. Interpret results and connect an explicit action

Advanced/direct `IAnomaly` contains `id`, `type`, `severity`, normalized `score` and `confidence`, `actualValue`, optional `expectedValue`, absolute `deviation`, `data`, `timestamp`, `description`, and required `context`. Optional resolution/false-positive flags are metadata, not proof of delivered remediation. Base severity uses `score * confidence` (critical ≥0.9, high ≥0.7, medium ≥0.4).

An empty result may mean normal data, disabled/unready detection, or—on the basic service—a caught detection failure. Check readiness and logs before interpreting `[]` as healthy. Scores are algorithm outputs, not calibrated attack probabilities.

Detection does not reject HTTP requests, change decorators, or automatically tighten Shield quotas. Explicitly implement the desired alert/remediation in trusted application code; avoid feedback loops that punish normal seasonal traffic. Use [operations.md](references/operations.md) for alerting, collection, management, performance and their limits.

## 5. Verify and hand off

- Compile the exact imports and config with the consumer's TypeScript/Nest setup.
- Exercise configure/train/readiness, normal samples, a spike/drop, insufficient history, reset/retrain and disabled detection.
- Verify stream isolation and bounded input; use representative cycles before choosing seasonal models.
- For module integration, bootstrap and close the real Nest app; type-checking alone does not verify dependency injection or timer cleanup.
- Verify delivery in the external alert destination if delivery is requested. `SENT` means the transport accepted the notification, not inbox/handset delivery. See [notifications.md](references/notifications.md) for SMTP, webhook, Slack and Twilio SMS, retries and status semantics.
- Report the algorithm, warm-up requirements, actual checks and unimplemented integrations. Use [evals/evals.json](evals/evals.json) for regression scenarios when revising this skill.

## Source map for repository work

Inspect `src/anomaly-detection/detectors/`, `interfaces/`, `providers.factory.ts`, `anomaly-detection.module.ts`, `services/` and `controllers/`; compare `src/services/anomaly-detection.service.ts` and `src/metrics/services/anomaly-detection.service.ts`. Check `src/index.ts`, `src/core/injection.decorators.ts`, and package exports before choosing a helper or import. Prefer the project's code graph for discovery. Never infer operational behavior solely from interfaces, comments or Swagger descriptions.
