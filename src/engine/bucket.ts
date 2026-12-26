import { RateAlgorithm } from "./algorithm.js";
import { positive, BudgetExceeded } from "./window.js";
export class TokenBucket extends RateAlgorithm<{ tokens: number; at: number }> {
  constructor(
    readonly capacityTokens: number,
    private readonly refill: number,
    private readonly intervalMs: number,
    maxKeys?: number,
  ) {
    super(maxKeys);
    positive(capacityTokens, "capacity");
    positive(refill, "refill");
    positive(intervalMs, "intervalMs");
  }
  protected evaluate(
    previous: { tokens: number; at: number } | undefined,
    units: number,
    now: number,
  ) {
    const tokens = previous
      ? Math.min(
          this.capacityTokens,
          previous.tokens + (Math.max(0, now - previous.at) * this.refill) / this.intervalMs,
        )
      : this.capacityTokens;
    if (units > tokens)
      throw new BudgetExceeded(
        "tokens",
        units > this.capacityTokens
          ? undefined
          : Math.ceil(((units - tokens) * this.intervalMs) / this.refill),
      );
    const balance = tokens - units;
    return {
      value: { tokens: balance, at: now },
      remaining: Math.floor(balance),
      until:
        now +
        Math.max(1, Math.ceil(((this.capacityTokens - balance) * this.intervalMs) / this.refill)),
    };
  }
}
