import type { QuotaRule } from "./quotas.js";
import { positive } from "./window.js";
export class CapacityRate {
  private free?: number;
  constructor(
    private readonly minimum: number,
    private readonly maximum: number,
    private readonly smoothing = 0.25,
  ) {
    if (
      positive(minimum, "minimum") > positive(maximum, "maximum") ||
      !(smoothing > 0 && smoothing <= 1)
    )
      throw new RangeError("Invalid capacity settings");
  }
  observe(busy: number, capacity: number) {
    if (!Number.isFinite(busy) || busy < 0 || !Number.isFinite(capacity) || capacity <= 0)
      throw new RangeError("Invalid capacity reading");
    const free = 1 - Math.min(1, busy / capacity);
    this.free = this.free === undefined ? free : this.free + (free - this.free) * this.smoothing;
    return this.limit;
  }
  get limit() {
    return this.minimum + Math.floor((this.maximum - this.minimum) * (this.free ?? 0));
  }
  apply(rule: QuotaRule): QuotaRule {
    return { ...rule, limit: this.limit };
  }
}
