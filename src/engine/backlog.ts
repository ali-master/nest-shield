import { positive, BudgetExceeded } from "./window.js";
export class BacklogLimit {
  private pending = 0;
  constructor(readonly max: number) {
    positive(max, "max");
  }
  async enqueue<T>(depth: () => Promise<number>, send: () => Promise<T>) {
    if (this.pending >= this.max) throw new BudgetExceeded("backlog");
    this.pending++;
    try {
      const n = await depth();
      if (!Number.isSafeInteger(n) || n < 0) throw new Error("Invalid queue depth");
      if (n + this.pending > this.max) throw new BudgetExceeded("backlog");
      return await send();
    } finally {
      this.pending--;
    }
  }
}
