import { expect, it } from "vite-plus/test";
import { AdaptiveConcurrency } from "../../src/index.js";
it("reduce and recover the admission ceiling", async () => {
  const p = new AdaptiveConcurrency(200, 4);
  expect(p.observe(100)).toBe(2);
  expect(p.observe(500)).toBe(1);
  await p.run(async () => {
    await expect(p.run(async () => 0)).rejects.toThrow("pool");
  });
  expect(p.limit).toBe(2);
  await expect(
    p.run(async () => {
      throw new Error("failed");
    }),
  ).rejects.toThrow("failed");
  expect(p.limit).toBe(1);
});
