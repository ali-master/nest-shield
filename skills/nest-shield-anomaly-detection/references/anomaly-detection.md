# From a signal to an admission decision

## Choose the input

A latency sample for a Z-score detector, a count of requests per interval and a labeled outcome for drift analysis measure different things. Do not pass an anomaly object directly to a quota ledger.

In 3.0.0 the standalone engine includes route learning. Aggregate equal intervals, retain zero-traffic windows, exclude known incidents and use matched templates. A route identifier derived from raw URLs will exhaust the route capacity.

```ts
import { RouteBaselines } from "@usex/nest-shield/standalone"
const tracker = new RouteBaselines(20)
tracker.observe("/reports/:id", 0)
const summary = tracker.observe("/reports/:id", 10)
if (summary.samples !== 2 || summary.mean !== 5) throw Error("Baseline mismatch")
```

## Introduce a change gradually

- `SeasonalLimits` takes UTC samples. Include representative weekly cycles before preferring a seasonal bucket. Keep the configured fallback during warmup.
- `recommendLimit` needs a baseline and explicit bounds. Review the effect on legitimate traffic before applying a recommendation.
- `AnomalyResponse` consumes normalized scores and can temporarily lower a limit. The caller must pass the resulting limit into an actual admission path. Record expiry and test recovery with a known-good signal.
- `detectorDrift` compares independent windows of labeled prediction correctness. Keep unknown labels out of both denominators. Review cases behind `tuneRecommendation` before changing a threshold.

Verify a normal interval, a spike, repeated alerts during suppression, a return to normal and an insufficient-data case. If the task concerns notification delivery, capture a test receiver acknowledgement without contacting real recipients.
