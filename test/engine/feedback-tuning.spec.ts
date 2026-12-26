import { expect, it } from "vite-plus/test";
import { tuneRecommendation } from "../../src/index.js";
it("respect bounds and neutral reviews", async () => {
  expect(tuneRecommendation(100, ["strict", "ok"], 1, 200)).toBe(105);
  expect(tuneRecommendation(100, ["loose"], 95, 200)).toBe(95);
  expect(tuneRecommendation(100, ["strict", "loose"], 1, 200)).toBe(100);
  expect(tuneRecommendation(100, [], 1, 200)).toBe(100);
});
