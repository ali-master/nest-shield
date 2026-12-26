import { BudgetExceeded, identity, positive } from "./window.js";

export class ConcurrencyLimit {
  private readonly active = new Map<string, number>();
  private total = 0;
  constructor(
    readonly limit: number,
    readonly perKey = limit,
  ) {
    positive(limit, "limit");
    positive(perKey, "perKey");
  }
  get running() {
    return this.total;
  }
  acquire(key: string) {
    const count = this.active.get(identity(key)) ?? 0;
    if (this.total >= this.limit || count >= this.perKey) throw new BudgetExceeded("concurrency");
    this.total++;
    this.active.set(key, count + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.total--;
      const remaining = this.active.get(key)! - 1;
      if (remaining) this.active.set(key, remaining);
      else this.active.delete(key);
    };
  }
  async run<T>(key: string, work: () => Promise<T>) {
    const release = this.acquire(key);
    try {
      return await work();
    } finally {
      release();
    }
  }
}
