import { it, expect } from "vite-plus/test";
import { ConcurrencyLimit } from "../../src/index.js";
it("holds identity and service capacity until completion", async () => {
  const pool = new ConcurrencyLimit(2, 1);
  const first = pool.acquire("a");
  expect(() => pool.acquire("a")).toThrow("concurrency");
  const second = pool.acquire("b");
  expect(() => pool.acquire("c")).toThrow("concurrency");
  first();
  first();
  expect(pool.running).toBe(1);
  second();
  await expect(
    pool.run("a", async () => {
      throw new Error("offline");
    }),
  ).rejects.toThrow("offline");
  expect(pool.running).toBe(0);
});
