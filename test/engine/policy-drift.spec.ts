import { expect, it } from "vite-plus/test";
import { policyDrift } from "../../src/index.js";
it("compare effective rules independent of order", async () => {
  const make = (limit: number) => ({
    version: 1,
    policy: { rules: [{ id: "a", by: ["user"], period: 10, limit }] },
  });
  expect(
    policyDrift(make(1), {
      a: make(1),
      b: null,
      c: make(2),
      d: { ...make(1), version: 2 },
      e: { version: 1, policy: {} },
    }).map((r) => r.reason),
  ).toEqual(["missing", "content", "version", "invalid"]);
});
