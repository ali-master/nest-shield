import { positive, BudgetExceeded } from "./window.js";
export class PriorityEvents<T> {
  private items: { event: T; priority: number; expires: number }[] = [];
  constructor(
    private readonly capacity: number,
    private readonly now = Date.now,
  ) {
    positive(capacity, "capacity");
  }
  private prune() {
    const now = this.now();
    this.items = this.items.filter((row) => row.expires > now);
    return now;
  }
  push(event: T, priority: number, ttlMs: number) {
    if (!Number.isSafeInteger(priority)) throw new RangeError("Invalid priority");
    const expires = positive(this.prune() + positive(ttlMs, "ttlMs"), "expiry");
    if (this.items.length >= this.capacity) throw new BudgetExceeded("events");
    this.items.push({ event, priority, expires });
    this.items.sort((a, b) => b.priority - a.priority);
  }
  next() {
    this.prune();
    return this.items.shift()?.event;
  }
}
