import { positive, BudgetExceeded, identity } from "./window.js";
import type { AtomicState } from "./reservation.js";
export class LocalQuotaBlock {
  private left = 0;
  private until = 0;
  private pending?: Promise<void>;
  constructor(
    private state: AtomicState,
    private key: string,
    private total: number,
    private size: number,
    private windowMs: number,
  ) {
    identity(key);
    positive(total, "total");
    positive(size, "size");
    positive(windowMs, "window");
  }
  async consume() {
    while (!this.left || performance.now() >= this.until) {
      if (!this.pending)
        this.pending = this.refill().finally(() => {
          this.pending = undefined;
        });
      await this.pending;
    }
    return --this.left;
  }
  private async refill() {
    const start = performance.now();
    const { count, ttl } = await this.state.update("allocation", [this.key], ([raw], now) => {
      const row = (raw as { used: number; until: number } | undefined) ?? {
        used: 0,
        until: now + this.windowMs,
      };
      const count = Math.min(this.total - row.used, this.size);
      if (count <= 0) throw new BudgetExceeded("allocation");
      row.used += count;
      return {
        result: { count, ttl: row.until - now },
        writes: [{ value: row, until: row.until }],
      };
    });
    this.left = count;
    this.until = start + ttl;
    if (performance.now() >= this.until) throw new BudgetExceeded("expired allocation");
  }
}
