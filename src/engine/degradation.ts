import { identity } from "./window.js";
export class DegradationPolicy {
  private readonly thresholds = new Map<string, number>();
  private readonly disabled = new Set<string>();
  constructor(
    thresholds: Record<string, number>,
    private readonly margin = 0.05,
  ) {
    if (!Number.isFinite(margin) || margin < 0 || margin >= 1)
      throw new RangeError("Invalid margin");
    for (const [name, value] of Object.entries(thresholds)) {
      if (!(value > margin && value <= 1)) throw new RangeError("Invalid threshold");
      this.thresholds.set(identity(name), value);
    }
  }
  update(load: number) {
    if (!Number.isFinite(load) || load < 0 || load > 1) throw new RangeError("Invalid load");
    for (const [name, threshold] of this.thresholds) {
      if (load >= threshold) this.disabled.add(name);
      else if (load < threshold - this.margin) this.disabled.delete(name);
    }
    return [...this.disabled];
  }
  enabled(name: string) {
    if (!this.thresholds.has(name)) throw new TypeError("Unknown optional feature");
    return !this.disabled.has(name);
  }
  async run<T>(name: string, work: () => Promise<T>, fallback: () => T | Promise<T>) {
    return this.enabled(name) ? work() : fallback();
  }
}
