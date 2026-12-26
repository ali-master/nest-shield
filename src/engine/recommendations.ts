import type { TrafficBaseline } from "./route-baseline.js";
import { positive } from "./window.js";
export function recommendLimit(
  b: TrafficBaseline,
  floor: number,
  ceiling: number,
  minSamples = 30,
) {
  if (
    positive(floor, "floor") > positive(ceiling, "ceiling") ||
    ![b.mean, b.deviation].every((n) => Number.isFinite(n) && n >= 0)
  )
    throw new RangeError("Invalid baseline");
  if (positive(b.samples, "samples") < positive(minSamples, "minSamples")) return undefined;
  const expected = Math.ceil(b.mean + 2 * b.deviation);
  return {
    limit: Math.min(ceiling, Math.max(floor, expected)),
    constrained: expected > ceiling,
    samples: b.samples,
  };
}
