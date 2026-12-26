import { expect, it } from "vite-plus/test";
import { AsyncPolicies, UnifiedRuntime, QuotaLedger } from "../../src/index.js";
it("cover async resolution behavior", async () => {
  const r = new UnifiedRuntime(
    new AsyncPolicies(async (s) =>
      s.user ? { rules: [{ id: "x", by: ["user"], limit: 1, period: 1000 }] } : {},
    ),
    new QuotaLedger(),
  );
  expect((await r.admit({ user: "x" })).source).toBe("current");
  await expect(r.admit({})).rejects.toThrow();
});
