import { expect, it } from "vite-plus/test";
import { compileProtection, UnifiedRuntime, QuotaLedger } from "../../src/index.js";
it("cover compiled policy behavior", async () => {
  const b = compileProtection({ rules: [{ id: "a", limit: 2, period: 1000, by: ["user"] }] });
  expect(b.resolve()).toBe(b.resolve());
  expect(Object.isFrozen(b.resolve().policy.rules[0])).toBe(true);
  expect((await new UnifiedRuntime(b, new QuotaLedger()).admit({ user: "a" })).usage).toHaveLength(
    1,
  );
  expect(() => compileProtection({})).toThrow();
});
