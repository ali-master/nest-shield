import { forecastCapacity } from "./forecast.js";
import { positive } from "./window.js";
export function forecastSpend(
  samples: { at: number; used: number }[],
  budget: number,
  horizonMs: number,
) {
  const forecast = forecastCapacity(samples, budget);
  const projected =
    samples[samples.length - 1].used +
    (Math.max(0, forecast.growthPerSecond) * positive(horizonMs, "horizon")) / 1000;
  if (!Number.isFinite(projected)) throw new Error("Invalid projection");
  return { ...forecast, projected, over: projected > budget };
}
