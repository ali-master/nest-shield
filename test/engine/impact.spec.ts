import { expect, it } from "vite-plus/test";
import { policyImpact } from "../../src/index.js";
it("cover impact behavior", async () => {
  expect(
    policyImpact([
      { user: "a", before: true, after: false, value: 4 },
      { user: "a", before: false, after: true, value: 1 },
    ]),
  ).toEqual({ users: 1, denials: 0, revenue: -3 });
  expect(policyImpact([]).users).toBe(0);
});
