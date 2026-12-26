import { it, expect } from "vite-plus/test";
import { benchmarkProtection } from "../../src/index.js";
it("runs actual mechanisms with independent budgets", () => {
  const results = benchmarkProtection(20);
  expect(results.map((r) => r.name)).toEqual([
    "baseline",
    "window",
    "concurrency",
    "quota",
    "payload",
  ]);
  for (const r of results) {
    expect(r.nsPerOp).toBeGreaterThanOrEqual(0);
    expect(r.overheadNs).toBe(r.nsPerOp - results[0].nsPerOp);
  }
  expect(() => benchmarkProtection(1000001)).toThrow(RangeError);
});
