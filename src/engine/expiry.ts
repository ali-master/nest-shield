import { BudgetExceeded, positive } from "./window.js";
export class ExpiringMap<T> {
  private readonly rows = new Map<string, { value: T; until: number }>();
  constructor(private readonly capacity: number) {
    positive(capacity, "capacity");
  }
  get(key: string) {
    const row = this.rows.get(key);
    if (row && row.until > Date.now()) return row.value;
    this.rows.delete(key);
    return undefined;
  }
  delete(key: string) {
    this.rows.delete(key);
  }
  set(key: string, value: T, until: number) {
    positive(until, "expiresAt");
    if (!this.rows.has(key) && this.rows.size >= this.capacity) {
      const now = Date.now();
      for (const [id, row] of this.rows) if (row.until <= now) this.rows.delete(id);
      if (this.rows.size >= this.capacity) throw new BudgetExceeded("capacity");
    }
    this.rows.set(key, { value, until });
  }
}
