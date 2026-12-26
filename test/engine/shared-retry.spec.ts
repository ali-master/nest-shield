import { expect, it } from "vite-plus/test";
import { DistributedRetryBudget, retryOperation } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("shares retries without charging initial calls", async () => {
  let calls = 0;
  const budgets = redisPair().map(
    (s) => new DistributedRetryBudget(s, "api", { maxRetries: 1, windowMs: 60000 }),
  );
  const results = await Promise.allSettled(
    budgets.map((budget) =>
      retryOperation(
        async () => {
          calls++;
          throw new Error("offline");
        },
        { budget, delayMs: 0, attempts: 3, shouldRetry: () => true },
      ),
    ),
  );
  expect(calls).toBe(3);
  expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"]);
});
