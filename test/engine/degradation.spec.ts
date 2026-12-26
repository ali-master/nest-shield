import { expect, it } from "vite-plus/test";
import { DegradationPolicy } from "../../src/index.js";
it("preserves higher priority features and avoids flapping near the threshold", async () => {
  const p = new DegradationPolicy({ photos: 0.6, reviews: 0.9 });
  expect(p.update(0.7)).toEqual(["photos"]);
  expect(p.update(1)).toHaveLength(2);
  expect(p.update(0.88)).toHaveLength(2);
  expect(
    await p.run(
      "photos",
      async () => "live",
      () => "placeholder",
    ),
  ).toBe("placeholder");
  expect(p.update(0.8)).toEqual(["photos"]);
  expect(p.update(0.4)).toEqual([]);
  expect(() => p.enabled("auth")).toThrow("Unknown");
});
