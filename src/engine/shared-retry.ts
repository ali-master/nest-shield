import type { RedisState } from "../distributed/state.js";
import type { RetryBudgetOptions } from "./retry-budget.js";
import { identity, positive } from "./window.js";
export class DistributedRetryBudget {
  private readonly limit: number;
  private readonly windowMs: number;
  constructor(
    private readonly state: RedisState,
    private readonly dependency: string,
    options: RetryBudgetOptions,
  ) {
    identity(dependency);
    this.limit = options.maxRetries;
    if (!Number.isSafeInteger(this.limit) || this.limit < 0)
      throw new RangeError("Invalid retry count");
    this.windowMs = positive(options.windowMs, "windowMs");
  }
  tryAcquire() {
    return this.state.update("retry", [this.dependency], ([value], now) => {
      const times = ((value as number[] | undefined) ?? []).filter((t) => t > now - this.windowMs);
      if (times.length >= this.limit) return { result: false };
      times.push(now);
      return { result: true, writes: [{ value: times, until: now + this.windowMs }] };
    });
  }
}
