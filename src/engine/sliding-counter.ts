import { RateAlgorithm } from "./algorithm.js";
import { positive, BudgetExceeded } from "./window.js";
interface Buckets {
  start: number;
  current: number;
  previous: number;
}
export class SlidingWindowCounter extends RateAlgorithm<Buckets> {
  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    maxKeys?: number,
  ) {
    super(maxKeys);
    positive(limit, "limit");
    positive(windowMs, "windowMs");
  }
  protected evaluate(old: Buckets | undefined, units: number, now: number) {
    const width = this.windowMs;
    const start = now - (now % width);
    const previous =
      old?.start === start ? old.previous : old?.start === start - width ? old.current : 0;
    const current = (old?.start === start ? old.current : 0) + units;
    const remaining = Math.floor(this.limit - current - previous * (1 - (now - start) / width));
    if (remaining < 0) throw new BudgetExceeded("sliding counter");
    return { value: { start, previous, current }, remaining, until: start + 2 * width };
  }
}
