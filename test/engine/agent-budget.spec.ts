import { expect, it } from "vite-plus/test";
import { SharedAgentBudget } from "../../src/index.js";
it("cover agent budget behavior", async () => {
  const root = new SharedAgentBudget(10),
    a = root.child("a", 6),
    b = root.child("b");
  a.charge(6);
  expect(() => b.charge(5)).toThrow("budget");
  expect(b.remaining()).toBe(4);
  expect(() => a.charge(1)).toThrow("budget");
});
