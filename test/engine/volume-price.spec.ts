import { expect, it } from "vite-plus/test";
import { volumePrice } from "../../src/index.js";
it("cover volume price behavior", async () => {
  const t = [
    { through: 2, price: 4 },
    { through: 5, price: 1 },
  ];
  expect(volumePrice(2, t)).toBe(8);
  expect(volumePrice(3, t)).toBe(3);
  expect(() => volumePrice(-1, t)).toThrow("amount");
});
