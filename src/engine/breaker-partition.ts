import type { DistributedCircuitBreaker } from "./shared-breaker.js";
import { identity } from "./window.js";
export function partitionedRun<T>(
  breaker: DistributedCircuitBreaker,
  scope: { operation: string; tenant?: string; region?: string },
  work: () => Promise<T>,
) {
  const { operation, tenant, region } = scope;
  return breaker.run(
    JSON.stringify([
      identity(operation),
      tenant === undefined ? null : identity(tenant),
      region === undefined ? null : identity(region),
    ]),
    work,
  );
}
