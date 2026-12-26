import { expect, it } from "vite-plus/test";
import { usageStatement } from "../../src/index.js";
it("cover statements behavior", async () => {
  const a = { operation: "read", at: 1, units: 2, cost: 3 };
  expect(usageStatement([a, a, { ...a, at: 2 }], 1, 2).get("read")).toEqual({ units: 4, cost: 6 });
  expect(() => usageStatement([], 1, 1)).toThrow("period");
});
