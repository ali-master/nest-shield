import { expect, it } from "vite-plus/test";
import { jsonComplexity } from "../../src/index.js";
it("cover json limits behavior", async () => {
  expect(jsonComplexity({ a: [1] })).toEqual({ keys: 1, nodes: 3 });
  expect(() => jsonComplexity({ a: [1] }, { depth: 2 })).toThrow("depth");
  expect(() => jsonComplexity([1, 2], { array: 1 })).toThrow("length");
  expect(() => jsonComplexity({ a: 1, b: 2 }, { keys: 1 })).toThrow("keys");
});
