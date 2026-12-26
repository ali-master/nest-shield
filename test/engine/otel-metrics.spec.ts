import { expect, it } from "vite-plus/test";
import { decisionMetrics } from "../../src/index.js";
it("verify measurement units and invalid durations", async () => {
  const calls: unknown[] = [];
  const record = (...args: unknown[]) => {
    calls.push(args);
  };
  const measure = decisionMetrics({
    createCounter: () => ({ add: record }),
    createHistogram: (_, opts) => {
      expect(opts.unit).toBe("ms");
      return { record };
    },
  });
  measure(false, 5);
  expect(calls).toEqual([
    [1, { decision: "deny" }],
    [5, { decision: "deny" }],
  ]);
  expect(() => measure(true, -1)).toThrow("duration");
});
