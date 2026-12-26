import { it, expect } from "vite-plus/test";
import { estimateCosts } from "../../src/index.js";
it("prices each workload separately and excludes invalid counts", () => {
  const base = { allowed: 2, rejected: 1, cpuMs: 4, bytes: 100, costPerRequest: 0.25 };
  expect(estimateCosts([base, { ...base, allowed: 0, rejected: 3, costPerRequest: 1 }])).toEqual({
    used: { requests: 2, cpuMs: 8, bytes: 200, cost: 0.5 },
    avoided: { requests: 4, cpuMs: 16, bytes: 400, cost: 3.25 },
  });
  expect(() => estimateCosts([{ ...base, allowed: -1 }])).toThrow(RangeError);
  expect(() => estimateCosts([{ ...base, bytes: Infinity }])).toThrow(RangeError);
});
