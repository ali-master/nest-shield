import { BudgetExceeded, identity, positive } from "./window.js";
export interface ChargePlan {
  until: number;
  remaining: number;
  value: unknown;
}
export abstract class RateAlgorithm<S = unknown> {
  private readonly entries = new Map<string, { until: number; value: S }>();
  constructor(private readonly capacity = 10000) {
    positive(capacity, "maxKeys");
  }
  protected abstract evaluate(
    previous: S | undefined,
    units: number,
    now: number,
  ): ChargePlan & { value: S };
  preview(previous: unknown, units: number, now: number): ChargePlan {
    const plan = this.evaluate(previous as S | undefined, positive(units, "units"), now);
    if (!Number.isSafeInteger(plan.until) || plan.until <= now)
      throw new RangeError("Invalid expiration");
    return plan;
  }
  private prepare(key: string, units: number, now: number) {
    const old = this.entries.get(identity(key));
    positive(units, "units");
    if (!old && this.entries.size >= this.capacity) {
      for (const [id, row] of this.entries) if (row.until <= now) this.entries.delete(id);
      if (this.entries.size >= this.capacity) throw new BudgetExceeded("capacity");
    }
    const plan = this.evaluate(old && old.until > now ? old.value : undefined, units, now);
    if (!Number.isFinite(plan.until) || plan.until <= now)
      throw new RangeError("Invalid expiration");
    return () => {
      this.entries.set(key, plan);
      return plan.remaining;
    };
  }
  static chargeAll(rules: readonly RateAlgorithm[], key: string, units: number) {
    if (!rules.length || new Set(rules).size !== rules.length)
      throw new RangeError("Expected distinct limiters");
    const now = Date.now();
    const commits = rules.map((rule) => rule.prepare(key, units, now));
    return commits.map((commit) => commit());
  }
  consume(key: string, units = 1) {
    return this.prepare(key, units, Date.now())();
  }
}
