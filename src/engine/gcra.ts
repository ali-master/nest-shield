import { RateAlgorithm } from "./algorithm.js";
import { positive, BudgetExceeded } from "./window.js";
export class Gcra extends RateAlgorithm<number> {
  constructor(
    private readonly spacingMs: number,
    private readonly burst = 1,
    maxKeys?: number,
  ) {
    super(maxKeys);
    positive(spacingMs, "spacingMs");
    positive(burst, "burst");
    positive(spacingMs * burst, "horizon");
  }
  protected evaluate(old: number | undefined, units: number, now: number) {
    if (units > this.burst) throw new BudgetExceeded("gcra");
    const next = positive(Math.max(old ?? now, now) + units * this.spacingMs, "arrival");
    const slack = this.burst * this.spacingMs - (next - now);
    if (slack < 0) throw new BudgetExceeded("gcra", -slack);
    return { value: next, until: next, remaining: Math.floor(slack / this.spacingMs) };
  }
}
