import type { TokenUsage } from "./ai.js";
import type { UsageReconciliation } from "./reconcile.js";
import { identity } from "./window.js";
export function reconcileTokens(
  ledger: UsageReconciliation,
  usageId: string,
  provider: string,
  request: string,
  reported: TokenUsage,
  apply = false,
) {
  const { input, output } = reported;
  const total = input + output;
  if (![input, output, total].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new RangeError("Invalid usage");
  const ref = JSON.stringify(["ai", identity(provider), identity(request)]);
  return apply ? ledger.correct(ref, usageId, total) : ledger.difference(usageId, total);
}
