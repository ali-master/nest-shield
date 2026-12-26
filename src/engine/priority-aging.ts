import { positive, BudgetExceeded } from "./window.js";
export class PriorityQueueWithAging<T> {
  private rows: { value: T; score: number }[] = [];
  constructor(
    private ageMs: number,
    private max = 1000,
    private now = Date.now,
  ) {
    positive(ageMs, "age");
    positive(max, "max");
  }
  push(value: T, priority: number) {
    if (!Number.isSafeInteger(priority) || priority < 0 || priority > 100)
      throw new RangeError("Invalid priority");
    if (this.rows.length >= this.max) throw new BudgetExceeded("queue");
    this.rows.push({ value, score: priority - this.now() / this.ageMs });
  }
  take() {
    return this.rows.sort((a, b) => b.score - a.score).shift()?.value;
  }
}
