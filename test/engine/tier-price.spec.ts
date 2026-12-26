import { expect, it } from "vite-plus/test";
import { tierPrice } from "../../src/index.js";
it("cover tier price behavior", async () => {
  const t = [
    { through: 2, price: 4 },
    { through: 5, price: 1 },
  ];
  expect(tierPrice(3, t)).toBe(9);
  expect(tierPrice(0, t)).toBe(0);
  expect(() => tierPrice(6, t)).toThrow("Unpriced");
  expect(() => tierPrice(2, [...t, ...t])).toThrow("Unordered");
});
