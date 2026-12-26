import { expect, it } from "vite-plus/test";
import { controlEvidence } from "../../src/index.js";
it("cover evidence behavior", async () => {
  const report = JSON.parse(
    controlEvidence(["a", "b"], [{ control: "a", at: 1, artifact: "ref", passed: false }], 1, 2),
  );
  expect(report.controls.map((c: any) => c.status)).toEqual(["fail", "missing"]);
  expect(() => controlEvidence([], [], 1, 1)).toThrow("review");
});
