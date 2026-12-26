import { RateAlgorithm } from "./algorithm.js";
import { positive, BudgetExceeded } from "./window.js";
type Event = { at: number; units: number };
export class SlidingWindowLog extends RateAlgorithm<Event[]> {
  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    maxKeys?: number,
  ) {
    super(maxKeys);
    positive(limit, "limit");
    positive(windowMs, "windowMs");
  }
  protected evaluate(old: Event[] | undefined, units: number, now: number) {
    const value = (old ?? []).filter((row) => row.at > now - this.windowMs);
    const remaining = this.limit - value.reduce((n, row) => n + row.units, 0) - units;
    if (remaining < 0) {
      let need = -remaining;
      const expiry = value.find((row) => (need -= row.units) <= 0);
      throw new BudgetExceeded("sliding log", expiry ? expiry.at + this.windowMs - now : undefined);
    }
    value.push({ at: now, units });
    return { remaining, until: now + this.windowMs, value };
  }
}
