import { RouteBaselines } from "./route-baseline.js";
import { identity, positive } from "./window.js";
export class SeasonalLimits {
  private readonly stats: RouteBaselines;
  private readonly limits = new Map<string, number>();
  constructor(
    private readonly minimumSamples = 3,
    capacity = 5000,
  ) {
    positive(minimumSamples, "samples");
    this.stats = new RouteBaselines(capacity);
  }
  private keys(route: string, at: number) {
    const d = new Date(at);
    if (!Number.isFinite(d.getTime())) throw new RangeError("Invalid time");
    return [d.getUTCHours(), 24 + d.getUTCDay(), 31 + d.getUTCDay() * 24 + d.getUTCHours()].map(
      (n) => JSON.stringify([identity(route), n]),
    );
  }
  learn(route: string, at: number, count: number) {
    for (const key of this.keys(route, at)) {
      const b = this.stats.observe(key, count);
      if (b.samples >= this.minimumSamples)
        this.limits.set(key, Math.max(1, Math.ceil(b.mean + b.deviation)));
    }
  }
  limit(route: string, at: number, fallback: number) {
    const [hour, day, week] = this.keys(route, at);
    return (
      this.limits.get(week) ??
      this.limits.get(day) ??
      this.limits.get(hour) ??
      positive(fallback, "fallback")
    );
  }
}
