import { expect, it } from "vite-plus/test";
import { entitled } from "../../src/index.js";
it("cover entitlements behavior", async () => {
  const plans = new Map([["pro", ["export"]]]),
    s = { plan: "pro", active: true, until: 10 };
  expect(entitled(plans, s, "export", 9)).toBe(true);
  expect(entitled(plans, s, "export", 10)).toBe(false);
  expect(entitled(plans, s, "other", 1)).toBe(false);
});
