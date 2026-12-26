import { expect, it } from "vite-plus/test";
import { DistributedConcurrency, BudgetExceeded } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("shares a pool and releases failed work", async () => {
  const [a, b] = redisPair().map((s) => new DistributedConcurrency(s, 1));
  await expect(
    a.run("search", async () => {
      await expect(b.run("search", async () => 1)).rejects.toBeInstanceOf(BudgetExceeded);
      throw new Error("upstream");
    }),
  ).rejects.toThrow("upstream");
  expect(await b.run("search", async () => 2)).toBe(2);
});
