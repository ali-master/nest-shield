import { expect, it } from "vite-plus/test";
import { SeasonalLimits } from "../../src/index.js";
it("separate weekdays and hours in utc", async () => {
  const s = new SeasonalLimits(2);
  const day = 86400000;
  s.learn("q", 0, 10);
  expect(s.limit("q", 0, 2)).toBe(2);
  s.learn("q", 7 * day, 10);
  expect(s.limit("q", 14 * day, 2)).toBe(10);
  expect(s.limit("q", day, 2)).toBe(10);
  expect(s.limit("q", day + 3600000, 2)).toBe(2);
});
