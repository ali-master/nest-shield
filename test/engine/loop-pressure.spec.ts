import { expect, it } from "vite-plus/test";
import { pressureLimit, loopCapacity } from "../../src/index.js";
it("cover loop pressure behavior", async () => {
  expect(loopCapacity(20, { percentile: () => 87.5e6 }, 100)).toBe(10);
  expect(pressureLimit(20, 1)).toBe(0);
  expect(() => pressureLimit(20, -1)).toThrow("pressure");
});
