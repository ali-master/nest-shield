import { expect, it } from "vite-plus/test";
import { forecastSpend } from "../../src/index.js";
it("cover spend forecast behavior", async () => {
  expect(
    forecastSpend(
      [
        { at: 0, used: 1 },
        { at: 1000, used: 2 },
      ],
      4,
      3000,
    ),
  ).toMatchObject({ projected: 5, over: true, timeToFullMs: 2000 });
  expect(() => forecastSpend([], 4, 1)).toThrow("forecast");
});
