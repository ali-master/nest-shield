import { expect, it } from "vite-plus/test";
import { RetryStormGuard, RetryBudget } from "../../src/index.js";
it("bound nested and concurrent attempts", async () => {
  const g = new RetryStormGuard(1, new RetryBudget({ maxRetries: 2, windowMs: 60000 }));
  expect(await g.tryAcquire()).toBe(false);
  expect(await g.run(() => Promise.all([g.tryAcquire(), g.run(() => g.tryAcquire())]))).toEqual([
    true,
    false,
  ]);
  expect(await g.run(() => g.tryAcquire())).toBe(true);
  expect(await g.run(() => g.tryAcquire())).toBe(false);
});
