import { BudgetExceeded, identity, positive } from "./window.js";
import type { WindowLimit } from "./window.js";
import { ExpiringMap } from "./expiry.js";
interface Balance {
  base: number;
  extra: number;
  baseEnd: number;
  extraEnd: number;
}
export class BurstLimit {
  private readonly rows: ExpiringMap<Balance>;
  private readonly normal: WindowLimit;
  private readonly burst: WindowLimit;
  constructor(normal: WindowLimit, burst: Omit<WindowLimit, "maxKeys">) {
    for (const config of [normal, burst]) {
      positive(config.limit, "limit");
      positive(config.windowMs, "windowMs");
    }
    this.rows = new ExpiringMap(normal.maxKeys ?? 10000);
    this.normal = { ...normal };
    this.burst = { ...burst };
  }
  consume(key: string, points = 1) {
    positive(points, "points");
    const now = Date.now();
    const old = this.rows.get(identity(key));
    const row = { base: 0, extra: 0, baseEnd: 0, extraEnd: 0, ...old };
    if (row.baseEnd <= now) {
      row.base = 0;
      row.baseEnd = now + this.normal.windowMs;
    }
    if (row.extraEnd <= now) {
      row.extra = 0;
      row.extraEnd = 0;
    }
    const regular = Math.min(points, this.normal.limit - row.base);
    const excess = points - regular;
    if (excess > this.burst.limit - row.extra) throw new BudgetExceeded("burst");
    if (excess && !row.extraEnd) row.extraEnd = now + this.burst.windowMs;
    row.base += regular;
    row.extra += excess;
    this.rows.set(key, row, Math.max(row.baseEnd, row.extraEnd));
    return {
      regular,
      excess,
      remaining: this.normal.limit - row.base,
      burstRemaining: this.burst.limit - row.extra,
    };
  }
}
