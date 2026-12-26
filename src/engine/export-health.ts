import { positive } from "./window.js";
export class ExportHealth {
  private stats = { failures: 0, dropped: 0, slow: 0, pending: 0, lastMs: 0 };
  constructor(
    private readonly slowMs: number,
    private readonly clock = () => performance.now(),
  ) {
    positive(slowMs, "slowMs");
  }
  snapshot() {
    return { ...this.stats };
  }
  async send(count: number, exportBatch: () => Promise<number>) {
    positive(count, "count");
    const start = this.clock();
    this.stats.pending += count;
    try {
      const accepted = await exportBatch();
      if (!Number.isSafeInteger(accepted) || accepted < 0 || accepted > count)
        throw new RangeError("Invalid receipt");
      this.stats.dropped += count - accepted;
      return accepted;
    } catch (error) {
      this.stats.failures++;
      this.stats.dropped += count;
      throw error;
    } finally {
      this.stats.pending -= count;
      this.stats.lastMs = this.clock() - start;
      if (this.stats.lastMs >= this.slowMs) this.stats.slow++;
    }
  }
}
