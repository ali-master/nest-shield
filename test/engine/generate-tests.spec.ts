import { expect, it } from "vite-plus/test";
import { policyTests } from "../../src/index.js";
it("cover generate tests behavior", async () => {
  const code = policyTests({
    rules: [
      { id: "a", by: ["user"], limit: 2, period: 10000 },
      { id: "b", by: ["team"], limit: 1, period: 10000 },
    ],
  });
  expect(code).toContain('test("a+b"');
  expect(code.match(/assert.throws/g)).toHaveLength(3);
});
