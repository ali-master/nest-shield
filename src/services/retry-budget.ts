import { ConfigurationException } from "../core/exceptions.js";

export interface RetryBudgetOptions {
  maxRetries: number;
  windowMs: number;
}

/** A rolling limit on extra attempts shared by callers of one dependency. */
export class RetryBudget {
  private readonly maxRetries: number;
  private readonly windowMs: number;
  private readonly timestamps: number[] = [];

  constructor({ maxRetries, windowMs }: RetryBudgetOptions) {
    if (
      !Number.isSafeInteger(maxRetries) ||
      maxRetries < 0 ||
      !Number.isSafeInteger(windowMs) ||
      windowMs < 1
    ) {
      throw new ConfigurationException(
        "Retry budget requires a non-negative integer limit and positive integer window",
      );
    }
    this.maxRetries = maxRetries;
    this.windowMs = windowMs;
  }

  get remaining(): number {
    const cutoff = performance.now() - this.windowMs;
    let expired = 0;
    while (this.timestamps[expired] <= cutoff) expired++;
    if (expired) this.timestamps.splice(0, expired);
    return this.maxRetries - this.timestamps.length;
  }

  tryAcquire(): boolean {
    if (this.remaining === 0) return false;
    this.timestamps.push(performance.now());
    return true;
  }
}
