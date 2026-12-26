import { expect, it } from "vite-plus/test";
import { canManage } from "../../src/index.js";
it("cover scoped grants behavior", async () => {
  const scope = { organization: "o", environment: "prod", service: "api", policy: "p" },
    grants = [{ role: "admin", scope, actions: ["read"] as const }];
  expect(canManage(grants, ["admin"], "read", scope)).toBe(true);
  expect(canManage(grants, ["admin"], "read", { ...scope, organization: "x" })).toBe(false);
  expect(canManage(grants, [], "read", scope)).toBe(false);
});
