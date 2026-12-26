import { positive, identity, BudgetExceeded } from "./window.js";
export class WeightedQueue<T> {
  private time = 0;
  private pending: { tenant: string; finish: number; value: T }[] = [];
  constructor(
    private weights: ReadonlyMap<string, number>,
    private max = 1000,
  ) {
    positive(max, "capacity");
  }
  push(tenant: string, value: T, cost = 1) {
    if (this.pending.length >= this.max) throw new BudgetExceeded("queue");
    const weight = positive(this.weights.get(identity(tenant)) ?? 1, "weight");
    let start = this.time;
    for (const row of this.pending) if (row.tenant === tenant) start = Math.max(start, row.finish);
    this.pending.push({ tenant, finish: start + positive(cost, "cost") / weight, value });
  }
  take() {
    this.pending.sort((a, b) => a.finish - b.finish);
    const item = this.pending.shift();
    if (item) this.time = this.pending.length ? item.finish : 0;
    return item?.value;
  }
}
