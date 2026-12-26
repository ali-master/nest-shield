import { expect, it } from "vite-plus/test";
import { temporaryAccess } from "../../src/index.js";
it("cover temporary grants behavior", async () => {
  const scope = { organization: "o", environment: "prod", service: "s", policy: "p" },
    g = [{ role: "ops", actions: ["edit"] as const, scope, from: 1, until: 10 }];
  expect(temporaryAccess(g, ["ops"], "edit", scope, 1)).toBe(true);
  expect(temporaryAccess(g, ["ops"], "edit", scope, 10)).toBe(false);
});
