import { expect, it } from "vite-plus/test";
import { burnProtection } from "../../src/index.js";
it("cover burn rate behavior", async () => {
  const rule = { id: "x", limit: 100, period: 1000, by: ["user"] as const },
    bad = { total: 100, failures: 10 };
  expect(burnProtection(rule, 0.99, [bad, bad], 2).rule.limit).toBeLessThan(30);
  expect(burnProtection(rule, 0.99, [bad, { ...bad, failures: 0 }], 2).triggered).toBe(false);
});
