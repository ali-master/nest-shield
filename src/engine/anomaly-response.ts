import { positive } from "./window.js";
export class AnomalyResponse {
  private until = 0;
  constructor(
    private readonly threshold: number,
    private readonly ceiling: number,
    private readonly ttlMs: number,
    private readonly now = Date.now,
  ) {
    if (!(threshold > 0 && threshold <= 1)) throw new RangeError("Invalid threshold");
    positive(ceiling, "ceiling");
    positive(ttlMs, "ttlMs");
  }
  observe(score: number) {
    if (!Number.isFinite(score) || score < 0 || score > 1) throw new RangeError("Invalid score");
    if (score >= this.threshold) this.until = this.now() + this.ttlMs;
  }
  limit(normal: number) {
    positive(normal, "normal");
    return this.now() < this.until ? Math.min(normal, this.ceiling) : normal;
  }
}
