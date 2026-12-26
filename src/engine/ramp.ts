import { positive } from "./window.js";
export class RecoveryRamp {
  private started = Number.NEGATIVE_INFINITY;
  private active = 0;
  constructor(
    private readonly max: number,
    private readonly durationMs: number,
    private readonly now = () => performance.now(),
  ) {
    positive(max, "max");
    positive(durationMs, "durationMs");
  }
  recover() {
    this.started = this.now();
  }
  get capacity() {
    return Math.min(
      this.max,
      1 + Math.floor((Math.max(0, this.now() - this.started) * (this.max - 1)) / this.durationMs),
    );
  }
  async run<T>(task: () => Promise<T>) {
    if (!(this.active < this.capacity)) throw new Error("Recovery capacity exhausted");
    this.active++;
    try {
      return await task();
    } finally {
      this.active--;
    }
  }
}
