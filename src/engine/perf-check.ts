export interface PerformanceSample {
  latencyNs: number;
  rss: number;
  throughput: number;
}
export function performanceRegressions(
  base: PerformanceSample,
  current: PerformanceSample,
  tolerance = 0.25,
) {
  const metrics = ["latencyNs", "rss", "throughput"] as const;
  if (
    !Number.isFinite(tolerance) ||
    tolerance < 0 ||
    tolerance >= 1 ||
    metrics.some((k) => [base[k], current[k]].some((v) => !Number.isFinite(v) || v <= 0))
  )
    throw new Error("Invalid sample");
  return metrics.filter((k) =>
    k === "throughput"
      ? current[k] < base[k] * (1 - tolerance)
      : current[k] > base[k] * (1 + tolerance),
  );
}
