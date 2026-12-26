import { it, expect } from "vite-plus/test";
import { redisPair, port } from "./redis-fixture.js";
import { DistributedLeases, BudgetExceeded } from "../../src/index.js";
import { setTimeout as delay } from "node:timers/promises";
it.skipIf(!port)("fences expired owners and checks releases", async () => {
  const [x, y] = redisPair();
  const a = new DistributedLeases(x, 100);
  const b = new DistributedLeases(y, 5000);
  const first = await a.acquire("db");
  expect(await first.renew()).toBe(true);
  await expect(b.acquire("db")).rejects.toBeInstanceOf(BudgetExceeded);
  await delay(145);
  const next = await b.acquire("db");
  expect(next.fence).toBeGreaterThan(first.fence);
  expect(await first.release()).toBe(false);
  expect(await first.renew()).toBe(false);
  expect(await next.release()).toBe(true);
  expect(await next.release()).toBe(false);
});
