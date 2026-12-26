import type { QuotaRule } from "./quotas.js";
import { positive } from "./window.js";
export function applyErrorBudget(
  rule: QuotaRule,
  objective: number,
  total: number,
  failures: number,
  floor = 1,
) {
  if (
    !Number.isFinite(objective) ||
    objective <= 0 ||
    objective >= 1 ||
    !Number.isSafeInteger(total) ||
    total < 0 ||
    !Number.isSafeInteger(failures) ||
    failures < 0 ||
    failures > total ||
    positive(floor, "floor") > positive(rule.limit, "limit")
  )
    throw new RangeError("Invalid error budget");
  const allowed = Math.round(total * (1 - objective) * 1e9) / 1e9;
  const remaining = failures === 0 ? 1 : Math.max(0, 1 - failures / allowed);
  return {
    remaining,
    rule: { ...rule, limit: floor + Math.floor((rule.limit - floor) * remaining) },
  };
}
