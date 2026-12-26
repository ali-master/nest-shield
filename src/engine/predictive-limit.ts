import { forecastCapacity } from "./forecast.js";
import { positive } from "./window.js";
export function predictiveLimit(
  max: number,
  samples: Parameters<typeof forecastCapacity>[0],
  capacity: number,
  horizonMs: number,
) {
  const { timeToFullMs } = forecastCapacity(samples, capacity);
  positive(horizonMs, "horizon");
  return Math.floor(positive(max, "max") * Math.min(1, (timeToFullMs ?? horizonMs) / horizonMs));
}
