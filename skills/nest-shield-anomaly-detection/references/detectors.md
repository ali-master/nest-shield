# Detector selection and contracts

## Names are API-specific

| Registry/factory key | Class | Orchestrator/basic service display name |
|---|---|---|
| `zscore` | `ZScoreDetector` | `Z-Score Detector` |
| `threshold` | `ThresholdAnomalyDetector` | `Threshold Anomaly Detector` |
| `statistical` | `StatisticalAnomalyDetector` | `Statistical Anomaly Detector` |
| `seasonal` | `SeasonalAnomalyDetector` | `Seasonal Anomaly Detector` |
| `isolation-forest` | `IsolationForestDetector` | `Isolation Forest Detector` |
| `machine-learning` | `MachineLearningDetector` | `Machine Learning Detector` |
| `composite` | `CompositeAnomalyDetector` | `Composite Anomaly Detector` |
| `knn` | `KNNDetector` | Not registered in either service's active-detector map |

`switchDetector("knn")` is not a valid orchestrator recipe. Factory `create("knn")` returns an existing registry instance, not a fresh independent model. For independent tenants/streams, own separate instances. Import AnomalyDetectionModule before injecting its factory; standalone `new KNNDetector()` needs no module.

## Algorithms and practical boundaries

| Detector | Actual approach and controls | Boundary to explain |
|---|---|---|
| Z-score | Mean/std-dev baseline, rolling window, modified-Z confidence, adaptive threshold; `setBaseline()` and `getBaseline()` | One baseline for the instance; constant variance produces a zero Z-score. Use non-constant calibration data and test constant-series expectations separately. |
| Threshold | Per-source upper/lower and warning boundaries, rate-of-change, rolling/adaptive thresholds; `setThreshold(source, partial)`, `getThresholds()` | Train for readiness first; set explicit thresholds afterward. `threshold` in common config is a statistical multiplier, not simply the upper bound. |
| KNN | Scalar value neighbors, configurable normalization, distances, dynamic k and weighted voting | Does not implement arbitrary multivariate embedding inputs; one training set; detection may add new samples until its cap. |
| Statistical | Ensemble of Z-score, modified Z-score, IQR, Grubbs, Tukey and ESD-style strategies, source models | Test actual supported method selection; enum names such as one-class SVM are not proof every statistical path implements them. |
| Seasonal | Source patterns across configured periods, trend and seasonality adjustments | Epoch-ms timestamps and adequate cycle coverage matter; a short training set cannot establish daily/weekly reliability. |
| Isolation Forest | Randomized trees and engineered features, source models | Several feature extraction helpers return randomized placeholders. Do not describe this implementation as validated high-dimensional production ML. |
| Machine Learning | In-repo simplified autoencoder, LSTM, one-SVM, isolation-forest-ML and Gaussian-mixture strategies | Includes mock path lengths and random placeholder features; model labels do not establish genuine training quality or accuracy. |
| Composite | Six internally constructed detectors (all above except KNN); majority, weighted, adaptive-weighted, stacking, hierarchical strategies | Defaults to adaptive weighting; includes experimental children. Stacking is heuristic, not a trained meta-model. Child instances are separate from the module registry. |

Composite provides strategy selection, child enable/disable, weights, feedback and performance/statistics accessors. Inspect its concrete method signatures before generating calls: some types (including `EnsembleStrategy`) are not exported, so do not invent a public enum import. Management service wrappers return booleans/null or throw when the target capability is absent. A successful HTTP wrapper response is not proof a detector implements every capability.

## Lifecycle and common configuration

`IAnomalyDetector` requires `name`, `version`, `description`, `configure(config)`, async `detect(data, context?)`, `isReady()` and `reset()`; `train()` and `getModelInfo()` are optional at the interface level. Built-in classes derive from `BaseAnomalyDetector`, which supplies those optional methods.

The common config has:

- Required `enabled`, `sensitivity`, `threshold`, `windowSize`, `minDataPoints`.
- Optional `learningPeriod`; `seasonality` (`enabled`, `periods`, `adaptiveLearning`, `historicalWindowDays`); `outlierMethod`; `trendAnalysis`; `correlationAnalysis`; `businessRules`; `customParameters`.
- `SeasonalPeriod`: `hourly`, `daily`, `weekly`, `monthly`.
- `TrendMethod`: `linear_regression`, `exponential_smoothing`, `moving_average`.
- Business rule: `{ name, condition, action, severity, message }`; `BusinessRuleAction` includes `alert`, `suppress`, `escalate`, `auto_resolve`.

Use exported enum members in typed configs. Detector-specific implementation decides which fields take effect. Common sensitivity is not a universal, calibrated sensitivity knob. `learningPeriod` does not schedule automatic training for every detector.

`IDetectorContext` requires `currentTime`; optional fields include metadata, external factors, maintenance windows, deployments and performance requirements. Many base-derived detection paths skip maintenance windows and reduce confidence near deployments; KNN's detect method ignores context. Do not promise uniform handling across all algorithms.

Business-rule expressions use the project's bounded scalar expression evaluator, not JavaScript `eval`: no function calls, assignments or arbitrary property traversal. Restrict inputs to trusted policy authors and test the expression against the specific detector's context.

## KNN example

```typescript
import { KNNDetector, type IAnomalyData } from "@usex/nest-shield/anomaly-detection";

export async function createLatencyKnn(history: IAnomalyData[]) {
  const detector = new KNNDetector();
  detector.configure({
    enabled: true,
    k: 5,
    distanceMetric: "euclidean",
    anomalyThreshold: 2,
    normalizeData: true,
    minDataPoints: 20,
    minTrainingSamples: 20,
    maxTrainingSize: 1000,
    dynamicK: true,
    weightedVoting: true,
  });
  await detector.train(history);
  if (!detector.isReady()) throw new Error("KNN baseline is not ready");
  return detector;
}
```

KNN defaults are k=5, Euclidean, anomalyThreshold=2, normalization on, maxTrainingSize=10000, minTrainingSamples=20, dynamicK and weightedVoting on. Common defaults in its constructor include sensitivity=.8, threshold=.7, windowSize=100, minDataPoints=20. Supported distance values are `euclidean`, `manhattan`, `cosine`; verify behavior on the scalar representation rather than assuming standard multidimensional cosine semantics.

## Custom detectors

Implement `IAnomalyDetector` or extend `BaseAnomalyDetector` with `detect()` and `performTraining()`. Own registration and lifecycle in the application; merely exporting a custom class does not insert it into the services' private maps. The module's exported registry is a mutable Map, but the advanced service's display-name map and composite's children are separate registries. Avoid representing one registry insertion as system-wide installation.
