import { positive, identity, BudgetExceeded } from "./window.js";
export interface TrafficBaseline {
  samples: number;
  mean: number;
  deviation: number;
}
export class RouteBaselines {
  private routes = new Map<string, { n: number; mean: number; squares: number }>();
  constructor(private readonly capacity = 500) {
    positive(capacity, "capacity");
  }
  observe(route: string, count: number): TrafficBaseline {
    if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("Invalid sample");
    const prior = this.routes.get(identity(route));
    if (!prior && this.routes.size >= this.capacity) throw new BudgetExceeded("routes");
    const row = prior ?? { n: 0, mean: 0, squares: 0 };
    const diff = count - row.mean;
    row.n++;
    row.mean += diff / row.n;
    row.squares += diff * (count - row.mean);
    this.routes.set(route, row);
    return { samples: row.n, mean: row.mean, deviation: Math.sqrt(row.squares / row.n) };
  }
}
