import { expect, it } from "vite-plus/test";
import { performanceRegressions } from "../../src/index.js";
it("cover perf check behavior", async () => {
  const base = { latencyNs: 100, rss: 100, throughput: 100 };
  expect(performanceRegressions(base, { ...base, throughput: 50, rss: 200 })).toEqual([
    "rss",
    "throughput",
  ]);
  expect(performanceRegressions(base, base)).toEqual([]);
});
