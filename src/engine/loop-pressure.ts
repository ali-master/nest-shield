import { positive } from "./window.js";
export function pressureLimit(max: number, ratio: number) {
  if (!Number.isFinite(ratio) || ratio < 0) throw new RangeError("Invalid pressure");
  return Math.floor(positive(max, "capacity") * Math.max(0, Math.min(1, (1 - ratio) * 4)));
}
export function loopCapacity(
  max: number,
  histogram: { percentile(n: number): number },
  limitMs: number,
) {
  return pressureLimit(max, histogram.percentile(99) / 1e6 / positive(limitMs, "limit"));
}
