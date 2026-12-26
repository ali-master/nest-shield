import { pressureLimit } from "./loop-pressure.js";
export function cpuCapacity(max: number, delta: NodeJS.CpuUsage, elapsedMs: number, cores: number) {
  if (
    [delta.user, delta.system, elapsedMs, cores].some((n) => !Number.isFinite(n) || n < 0) ||
    !elapsedMs ||
    !cores
  )
    throw new RangeError("Invalid CPU sample");
  return pressureLimit(max, (delta.user + delta.system) / (elapsedMs * 1000 * cores));
}
