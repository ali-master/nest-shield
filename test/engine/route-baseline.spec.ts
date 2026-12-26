import { expect, it } from "vite-plus/test";
import { RouteBaselines } from "../../src/index.js";
it("update variance without retaining requests", async () => {
  const b = new RouteBaselines(2);
  b.observe("a", 2);
  b.observe("b", 100);
  expect(b.observe("a", 4)).toEqual({ mean: 3, samples: 2, deviation: 1 });
  expect(() => b.observe("c", 1)).toThrow("routes");
  expect(() => b.observe("a", -1)).toThrow("sample");
});
