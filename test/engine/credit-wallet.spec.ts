import { expect, it } from "vite-plus/test";
import { CreditWallet } from "../../src/index.js";
it("cover credit wallet behavior", async () => {
  let now = 1;
  const w = new CreditWallet(() => now);
  w.topUp(5, 20);
  w.topUp(2, 10);
  const settle = w.reserve(3);
  expect(w.balance()).toBe(4);
  now = 10;
  settle(false);
  expect(w.balance()).toBe(5);
  expect(() => settle(true)).toThrow("settled");
  w.draw(5);
  expect(() => w.draw(1)).toThrow("credit");
});
