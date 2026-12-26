import { positive } from "./window.js";
export function latencyPressure(samples: readonly number[], p95Ms: number, p99Ms: number) {
  if (
    !samples.length ||
    samples.some((n) => !Number.isFinite(n) || n < 0) ||
    positive(p95Ms, "p95") > positive(p99Ms, "p99")
  )
    throw new RangeError("Invalid latency sample");
  const sorted = [...samples].sort((a, b) => a - b),
    p95 = sorted[Math.ceil(0.95 * sorted.length) - 1],
    p99 = sorted[Math.ceil(0.99 * sorted.length) - 1];
  return { p95, p99, shed: p95 > p95Ms || p99 > p99Ms };
}
