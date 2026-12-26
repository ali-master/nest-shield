import { positive } from "./window.js";
export function detectorDrift(
  reference: readonly boolean[],
  recent: readonly boolean[],
  tolerance: number,
  minSamples = 30,
) {
  if (!(tolerance > 0 && tolerance <= 1)) throw new RangeError("Invalid tolerance");
  if (Math.min(reference.length, recent.length) < positive(minSamples, "samples")) return undefined;
  function errorRate(rows: readonly boolean[]) {
    if (rows.some((v) => typeof v !== "boolean")) throw new TypeError("Invalid label");
    return rows.filter((v) => !v).length / rows.length;
  }
  const baseline = errorRate(reference),
    current = errorRate(recent);
  return { baseline, current, drifted: current - baseline >= tolerance };
}
