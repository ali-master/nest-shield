import { BudgetExceeded, identity, positive } from "./window.js";
export interface TenantAllowance {
  limit: number;
  lend: number;
  borrow: number;
}
export class QuotaBorrowing {
  private readonly plans = new Map<string, TenantAllowance>();
  private balances = new Map<string, number>();
  private end = 0;
  constructor(
    plans: Record<string, TenantAllowance>,
    private readonly windowMs: number,
  ) {
    positive(windowMs, "windowMs");
    for (const [id, p] of Object.entries(plans)) {
      if (
        !Number.isSafeInteger(p.borrow) ||
        p.borrow < 0 ||
        !Number.isSafeInteger(p.lend) ||
        p.lend < 0 ||
        p.lend > positive(p.limit, "limit")
      )
        throw new RangeError("Invalid allowance");
      this.plans.set(identity(id), { ...p });
    }
  }
  consume(id: string, units = 1) {
    positive(units, "units");
    const plan = this.plans.get(id);
    if (!plan) throw new BudgetExceeded("unknown tenant");
    const now = Date.now();
    if (now >= this.end) {
      this.end = now + this.windowMs;
      this.balances.clear();
    }
    const used = (this.balances.get(id) ?? 0) + units;
    const borrowed = Math.max(0, used - plan.limit);
    let available = 0;
    for (const [key, p] of this.plans) {
      const remaining = p.limit - (key === id ? used : (this.balances.get(key) ?? 0));
      available += Math.min(p.lend, remaining);
    }
    if (borrowed > plan.borrow || available < 0)
      throw new BudgetExceeded("tenant reserve", this.end - now);
    this.balances.set(id, used);
    return { used, borrowed };
  }
}
