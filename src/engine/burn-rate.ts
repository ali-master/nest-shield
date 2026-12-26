import { applyErrorBudget } from "./slo.js";
import type { QuotaRule } from "./quotas.js";
import { positive } from "./window.js";
export function burnProtection(
  rule: QuotaRule,
  objective: number,
  windows: { total: number; failures: number }[],
  threshold: number,
) {
  if (!windows.length || !Number.isFinite(threshold) || threshold <= 0)
    throw new RangeError("Invalid burn threshold");
  const rates = windows.map(({ total, failures }) => {
    applyErrorBudget(rule, objective, positive(total, "requests"), failures);
    return failures / total / (1 - objective);
  });
  const burn = Math.min(...rates);
  return {
    rates,
    triggered: burn >= threshold,
    rule: {
      ...rule,
      limit:
        burn >= threshold ? Math.max(1, Math.floor((rule.limit * threshold) / burn)) : rule.limit,
    },
  };
}
