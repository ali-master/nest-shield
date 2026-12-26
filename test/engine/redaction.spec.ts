import { expect, it } from "vite-plus/test";
import { redactAttributes } from "../../src/index.js";
it("mask nested fields and circular values", async () => {
  const a = { user: [{ "API-Key": "private", id: 2, email: "hidden" }], self: {} };
  a.self = a;
  expect(redactAttributes(a, ["EMAIL"])).toEqual({
    user: [{ "API-Key": "[redacted]", id: 2, email: "[redacted]" }],
    self: "[removed]",
  });
  expect(a.user[0]["API-Key"]).toBe("private");
});
