import { expect, it } from "vite-plus/test";
import { importProtection } from "../../src/index.js";
it("cover openapi import behavior", async () => {
  const r = importProtection(
    { paths: { "/a": { get: { operationId: "read", "x-rate-limit": 2 }, parameters: [] } } },
    10,
    1000,
  );
  expect(r.get("GET /a")?.rules[0].limit).toBe(2);
  expect(() => importProtection({ paths: { "/": { post: {} } } }, 0, 1000)).toThrow();
});
