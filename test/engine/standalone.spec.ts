import { expect, it } from "vite-plus/test";
import { RateLimiterMemory } from "rate-limiter-flexible";
import {
  BudgetExceeded,
  BulkheadPolicy,
  ConfigurationException,
  consumePoints,
  withTimeout,
  getShieldSignal,
  WindowBudget,
} from "../../src/engine/index.js";

it("returns weighted and shadow decisions but propagates store failures", async () => {
  const limiter = new RateLimiterMemory({ points: 3, duration: 60 });
  expect(await consumePoints(limiter, "a", 2)).toMatchObject({
    allowed: true,
    remaining: 1,
    consumed: 2,
  });
  expect(await consumePoints(limiter, "a", 2)).toMatchObject({
    allowed: false,
    wouldBlock: true,
    remaining: 0,
  });
  expect(await consumePoints(limiter, "separate", 4, "shadow")).toMatchObject({
    allowed: true,
    wouldBlock: true,
  });
  await expect(consumePoints(limiter, "a", 0)).rejects.toThrow("cost");
  await expect(
    consumePoints(
      {
        consume: async () => {
          throw new Error("offline");
        },
      },
      "a",
    ),
  ).rejects.toThrow("offline");
});
it("exposes framework-independent concurrency and cancellation errors", async () => {
  const pool = new BulkheadPolicy({ maxConcurrent: 1 });
  await pool.execute(async () => {
    await expect(pool.execute(async () => true)).rejects.toThrow(BudgetExceeded);
  });
  expect(() => new BulkheadPolicy({ maxConcurrent: 0 })).toThrow(ConfigurationException);
  await expect(
    withTimeout(10, async (signal) => {
      expect(signal).toBe(getShieldSignal());
      return new Promise(() => {});
    }),
  ).rejects.toMatchObject({ name: "TimeoutError" });
  expect(getShieldSignal()).toBeUndefined();
});
it("keeps live fixed windows when refusing new keys", () => {
  const window = new WindowBudget({ limit: 2, windowMs: 60000, maxKeys: 1 }, "writes");
  expect(window.consume("a")).toBe(1);
  expect(() => window.consume("b")).toThrow("capacity");
  expect(window.consume("a")).toBe(0);
  expect(() => window.consume("a")).toThrow("writes");
});
