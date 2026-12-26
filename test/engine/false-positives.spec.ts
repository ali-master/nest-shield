import { expect, it } from "vite-plus/test";
import { reviewDenials } from "../../src/index.js";
it("cover false positives behavior", async () => {
  const a = { id: "a", service: "s", at: 1, policy: "v", allowed: false };
  expect(
    reviewDenials([a, { ...a, id: "b" }, { ...a, allowed: true }], new Map([["a", true]])).get("v"),
  ).toEqual({ blocked: 2, reviewed: 1, falsePositives: 1 });
});
