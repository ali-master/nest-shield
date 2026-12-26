import { expect, it } from "vite-plus/test";
import { DistributedCircuitBreaker, BudgetExceeded } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
import { setTimeout as delay } from "node:timers/promises";
it.skipIf(!port)("allows a single probe and ignores stale completions", async () => {
  const [a, b] = redisPair().map((s) => new DistributedCircuitBreaker(s, 1, 100, 5000));
  const read = () => b.run("db", async () => 7);
  await a.run("db", async () => {
    await expect(
      b.run("db", async () => {
        throw new Error("db");
      }),
    ).rejects.toThrow("db");
  });
  await expect(read()).rejects.toBeInstanceOf(BudgetExceeded);
  await delay(120);
  await a.run("db", async () => {
    await expect(read()).rejects.toBeInstanceOf(BudgetExceeded);
  });
  expect(await read()).toBe(7);
});
