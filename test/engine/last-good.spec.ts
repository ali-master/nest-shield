import { expect, it } from "vite-plus/test";
import { LastGoodPolicy } from "../../src/index.js";
it("cover last good behavior", async () => {
  let now = 1;
  const b = new LastGoodPolicy(10, () => now);
  expect(() => b.resolve()).toThrow("usable");
  await b.refresh(async () => ({ rules: [{ id: "a", limit: 1, period: 1000, by: ["user"] }] }));
  expect((await b.refresh(async () => ({}))).fresh).toBe(false);
  now = 11;
  expect(() => b.resolve()).toThrow("usable");
});
