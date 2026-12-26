import { it, expect } from "vite-plus/test";
import { forecastCapacity } from "../../src/index.js";
it("fits irregular samples and projects from latest usage", () => {
  const series = [0, 1000, 3000].map((at) => ({ at, used: at / 100 }));
  expect(forecastCapacity(series, 50)).toEqual({
    growthPerSecond: 10,
    headroom: 20,
    timeToFullMs: 2000,
    fullAt: 5000,
  });
  expect(forecastCapacity(series, 20).timeToFullMs).toBe(0);
  expect(
    forecastCapacity(
      series.map((row) => ({ ...row, used: 1 })),
      10,
    ).fullAt,
  ).toBeNull();
  expect(() => forecastCapacity([series[1], series[1]], 20)).toThrow(RangeError);
});
