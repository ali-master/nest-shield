import { expect, it } from "vite-plus/test";
import { DistributedAIBudget, BudgetExceeded } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("reserves both limits and refunds at most once", async () => {
  const [a, b] = redisPair().map(
    (s) => new DistributedAIBudget(s, { tokens: 10, cost: 100 }, 60000),
  );
  const hold = await a.reserve("org", { tokens: 6, cost: 70 });
  await expect(b.reserve("org", { tokens: 1, cost: 31 })).rejects.toBeInstanceOf(BudgetExceeded);
  const actual = { tokens: 3, cost: 20 };
  const result = await Promise.all([hold.settle(actual), b.settle("org", hold.id, actual)]);
  expect(result.sort((a, b) => Number(a) - Number(b))).toEqual([false, true]);
  await b.reserve("org", { tokens: 7, cost: 80 });
  await expect(a.reserve("org", { tokens: 1, cost: 0 })).rejects.toBeInstanceOf(BudgetExceeded);
});
