import { expect, it } from "vite-plus/test";
import { cpuCapacity } from "../../src/index.js";
it("cover cpu pressure behavior", async () => {
  expect(cpuCapacity(12, { user: 400000, system: 100000 }, 1000, 0.5)).toBe(0);
  expect(cpuCapacity(12, { user: 400000, system: 100000 }, 1000, 1)).toBe(12);
  expect(() => cpuCapacity(10, { user: 1, system: 0 }, 0, 1)).toThrow("CPU");
});
