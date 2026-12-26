import { positive, BudgetExceeded } from "./window.js";
export class AdaptiveConcurrency {
  private active = 0;
  private capacity: number;
  constructor(
    private readonly targetMs: number,
    private readonly max: number,
    private readonly min = 1,
  ) {
    positive(targetMs, "targetMs");
    if (positive(min, "min") > positive(max, "max")) throw new RangeError("Invalid bounds");
    this.capacity = min;
  }
  get limit() {
    return this.capacity;
  }
  observe(ms: number) {
    if (!Number.isFinite(ms) || ms < 0) throw new RangeError("Invalid latency");
    this.capacity =
      ms > this.targetMs
        ? Math.max(this.min, Math.floor(this.capacity * 0.7))
        : Math.min(this.max, this.capacity + 1);
    return this.limit;
  }
  async run<T>(work: () => Promise<T>) {
    if (this.active >= this.capacity) throw new BudgetExceeded("adaptive pool");
    this.active++;
    const at = performance.now();
    let ok = false;
    try {
      const result = await work();
      ok = true;
      return result;
    } finally {
      this.active--;
      this.observe(ok ? performance.now() - at : this.targetMs + 1);
    }
  }
}
