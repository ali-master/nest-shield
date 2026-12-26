import { BudgetExceeded, identity, positive } from "./window.js";
import { ExpiringMap } from "./expiry.js";
export class ProgressivePenalties {
  private readonly rows: ExpiringMap<{ strikes: number; until: number }>;
  constructor(
    private readonly initialMs = 1000,
    private readonly maxMs = 60000,
    private readonly cooldownMs = 300000,
    capacity = 10000,
  ) {
    if (positive(initialMs, "initialMs") > positive(maxMs, "maxMs"))
      throw new RangeError("Invalid penalty range");
    positive(cooldownMs, "cooldownMs");
    this.rows = new ExpiringMap(capacity);
  }
  violate(key: string) {
    const strikes = (this.rows.get(identity(key))?.strikes ?? 0) + 1;
    const duration = Math.min(this.maxMs, this.initialMs * 2 ** Math.min(53, strikes - 1));
    const until = Date.now() + duration;
    this.rows.set(key, { strikes, until }, until + this.cooldownMs);
    return duration;
  }
  check(key: string) {
    const row = this.rows.get(identity(key));
    if (row && row.until > Date.now()) throw new BudgetExceeded("penalty", row.until - Date.now());
  }
}
