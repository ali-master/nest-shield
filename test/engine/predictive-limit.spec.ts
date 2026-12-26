import { expect, it } from "vite-plus/test";
import { predictiveLimit } from "../../src/index.js";
it("cover predictive limit behavior", async () => {
  expect(
    predictiveLimit(
      10,
      [
        { at: 0, used: 0 },
        { at: 100, used: 5 },
      ],
      10,
      200,
    ),
  ).toBe(5);
  expect(
    predictiveLimit(
      10,
      [
        { at: 0, used: 5 },
        { at: 100, used: 4 },
      ],
      10,
      200,
    ),
  ).toBe(10);
});
