import { positive } from "./window.js";
export class GradientLimit {
  private baseline: number | undefined;
  constructor(
    private readonly max: number,
    private readonly smoothing = 0.1,
  ) {
    positive(max, "max");
    if (!(smoothing > 0 && smoothing <= 1)) throw new RangeError("Invalid smoothing");
  }
  observe(latencyMs: number, inFlight: number) {
    if (!Number.isFinite(latencyMs) || latencyMs <= 0) throw new RangeError("Invalid latency");
    positive(inFlight, "inFlight");
    const base = this.baseline ?? latencyMs;
    const gradient = base / latencyMs;
    this.baseline = base + this.smoothing * (latencyMs - base);
    return {
      gradient,
      saturated: gradient < 0.9,
      limit: Math.min(this.max, Math.max(1, Math.floor(inFlight * Math.min(1.5, gradient) + 1))),
    };
  }
}
