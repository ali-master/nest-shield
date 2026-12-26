import { expect, it } from "vite-plus/test";
import { istioPolicy } from "../../src/index.js";
it("cover istio policy behavior", async () => {
  expect(istioPolicy("ns", "api", "auth", ["/*"]).spec.action).toBe("CUSTOM");
  expect(() => istioPolicy("ns", "api", "x", [])).toThrow("paths");
});
