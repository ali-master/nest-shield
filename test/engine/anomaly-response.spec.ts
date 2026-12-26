import { expect, it } from "vite-plus/test";
import { AnomalyResponse } from "../../src/index.js";
it("expire temporary mitigation without mutating defaults", async () => {
  let n = 0;
  const a = new AnomalyResponse(0.8, 5, 10, () => n);
  a.observe(0.5);
  expect(a.limit(20)).toBe(20);
  a.observe(0.8);
  expect(a.limit(20)).toBe(5);
  expect(a.limit(2)).toBe(2);
  n = 10;
  expect(a.limit(20)).toBe(20);
  expect(() => a.observe(NaN)).toThrow("score");
});
