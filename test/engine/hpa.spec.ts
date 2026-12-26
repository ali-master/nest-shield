import { expect, it } from "vite-plus/test";
import { scalingMetrics, shieldHpa } from "../../src/index.js";
it("validate pressure and autoscaling bounds", async () => {
  expect(scalingMetrics(3, 4, 0)).toContain("shield_saturation 0.75");
  expect(shieldHpa("orders", 1, 5).spec.metrics[0].pods.target.averageValue).toBe("750m");
  expect(() => shieldHpa("orders", 5, 1)).toThrow("limits");
  expect(() => scalingMetrics(0, 0, 3)).toThrow("capacity");
});
