import { it, expect } from "vite-plus/test";
import { applyErrorBudget } from "../../src/index.js";
it("recomputes the optional route limit from a base rule", () => {
  const rule = {
    limit: 100,
    period: 1000,
    id: "search",
    by: ["operation"] as const,
  };
  const read = (total: number, failed: number) => applyErrorBudget(rule, 0.99, total, failed, 10);
  expect(read(1000, 5).rule.limit).toBe(55);
  expect(read(1000, 11).rule.limit).toBe(10);
  expect(read(0, 0).rule.limit).toBe(100);
  expect(rule.limit).toBe(100);
  expect(() => read(1, 2)).toThrow(RangeError);
});
