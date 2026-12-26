import { expect, it } from "vite-plus/test";
import { detectorDrift } from "../../src/index.js";
it("require labeled evidence before reporting drift", async () => {
  expect(detectorDrift([true], [false], 0.1)).toBeUndefined();
  expect(detectorDrift([true, true], [false, true], 0.5, 2)?.drifted).toBe(true);
  expect(detectorDrift([false, false], [false, true], 0.1, 2)?.drifted).toBe(false);
});
