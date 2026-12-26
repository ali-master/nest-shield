export interface WorkloadCost {
  allowed: number;
  rejected: number;
  cpuMs: number;
  bytes: number;
  costPerRequest: number;
}
export function estimateCosts(workloads: Iterable<WorkloadCost>) {
  const used = { requests: 0, cpuMs: 0, bytes: 0, cost: 0 };
  const avoided = { ...used };
  for (const { allowed, rejected, cpuMs, bytes, costPerRequest } of workloads) {
    if (
      !Number.isSafeInteger(allowed) ||
      !Number.isSafeInteger(rejected) ||
      ![allowed, rejected, cpuMs, bytes, costPerRequest].every((n) => Number.isFinite(n) && n >= 0)
    )
      throw new RangeError("Invalid workload");
    for (const [target, count] of [
      [used, allowed],
      [avoided, rejected],
    ] as const) {
      target.requests += count;
      target.cpuMs += cpuMs * count;
      target.bytes += bytes * count;
      target.cost += costPerRequest * count;
      if (!Number.isSafeInteger(target.requests) || !Object.values(target).every(Number.isFinite))
        throw new RangeError("Workload overflow");
    }
  }
  return { used, avoided };
}
