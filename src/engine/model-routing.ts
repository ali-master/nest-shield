import { identity, BudgetExceeded } from "./window.js";
export interface ModelRoute {
  id: string;
  organizations: readonly string[];
  cost: number;
  latencyMs: number;
  available: number;
}
export function selectModel(
  org: string,
  routes: readonly ModelRoute[],
  maxCost: number,
  maxLatencyMs: number,
) {
  identity(org);
  if (![maxCost, maxLatencyMs].every((n) => Number.isFinite(n) && n >= 0))
    throw new RangeError("Invalid routing limits");
  const result = routes
    .filter(
      (r) =>
        r.organizations.includes(org) &&
        Number.isSafeInteger(r.available) &&
        r.available > 0 &&
        r.cost >= 0 &&
        r.cost <= maxCost &&
        r.latencyMs >= 0 &&
        r.latencyMs <= maxLatencyMs,
    )
    .sort((a, b) => a.cost - b.cost || a.latencyMs - b.latencyMs || b.available - a.available)[0];
  if (!result) throw new BudgetExceeded("model route");
  return identity(result.id);
}
