import { expect, it } from "vite-plus/test";
import { GradientLimit } from "../../src/index.js";
it("bound recommendations under rising latency", async () => {
  const g = new GradientLimit(10);
  expect(g.observe(50, 10).limit).toBe(10);
  expect(g.observe(200, 8)).toMatchObject({ saturated: true, limit: 3 });
  expect(() => g.observe(0, 8)).toThrow("latency");
});
