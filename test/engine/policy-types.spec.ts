import { expect, it } from "vite-plus/test";
import { policyTypes } from "../../src/index.js";
it("cover policy types behavior", async () => {
  expect(
    policyTypes({ rules: [{ id: "user", by: ["tenant"], limit: 1, period: 1000 }] }),
  ).toContain('type SubjectKey = "tenant"');
  expect(() => policyTypes({})).toThrow();
});
