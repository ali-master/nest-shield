import { expect, it } from "vite-plus/test";
import { selectModel } from "../../src/index.js";
it("exclude restricted and saturated candidates", async () => {
  const a = { id: "a", organizations: ["x"], cost: 2, latencyMs: 5, available: 1 };
  const routes = [a, { ...a, id: "b", cost: 1, available: 0 }, { ...a, id: "c", latencyMs: 3 }];
  expect(selectModel("x", routes, 2, 6)).toBe("c");
  expect(() => selectModel("y", routes, 2, 6)).toThrow("model route");
  expect(() => selectModel("x", routes, 1, 6)).toThrow("model route");
});
