import { positive, identity, BudgetExceeded } from "./window.js";
export class AlertCorrelation {
  private groups = new Map<string, { start: number; seen: Map<string, number>; total: number }>();
  private size = 0;
  constructor(
    private readonly windowMs: number,
    private readonly maxAlerts = 1000,
  ) {
    positive(windowMs, "windowMs");
    positive(maxAlerts, "maxAlerts");
  }
  record(service: string, severity: string, code: string) {
    const now = Date.now();
    const group = JSON.stringify([identity(service), identity(severity)]);
    identity(code);
    for (const [id, row] of this.groups) {
      if (now - row.start < this.windowMs) break;
      this.groups.delete(id);
      this.size -= row.seen.size;
    }
    const row = this.groups.get(group) ?? { start: now, seen: new Map<string, number>(), total: 0 };
    const count = row.seen.get(code) ?? 0;
    if (!count) {
      if (this.size >= this.maxAlerts) throw new BudgetExceeded("alert capacity");
      this.size++;
    }
    row.seen.set(code, count + 1);
    row.total++;
    this.groups.set(group, row);
    return {
      notify: count === 0,
      service,
      severity,
      start: row.start,
      total: row.total,
      counts: Object.fromEntries(row.seen),
    };
  }
}
