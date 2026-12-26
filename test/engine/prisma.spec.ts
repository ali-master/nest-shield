import { it, expect, vi } from "vite-plus/test";
import { prismaProtection, ConcurrencyLimit, BudgetExceeded } from "../../src/index.js";
it("holds an overdue database slot until the driver returns", async () => {
  vi.useFakeTimers();
  try {
    const pool = new ConcurrencyLimit(1);
    const run = prismaProtection(pool, 10).query.$allOperations;
    let done!: () => void;
    const slow = run({
      args: {},
      query: () =>
        new Promise<void>((resolve) => {
          done = resolve;
        }),
    });
    const check = expect(slow).rejects.toMatchObject({ name: "TimeoutError" });
    await vi.advanceTimersByTimeAsync(11);
    await check;
    const fast = () => run({ model: "Order", args: { id: 2 }, query: async (args) => args.id });
    await expect(fast()).rejects.toBeInstanceOf(BudgetExceeded);
    done();
    await vi.advanceTimersByTimeAsync(0);
    await expect(fast()).resolves.toBe(2);
    expect(pool.running).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
it("propagates driver failures and frees the slot", async () => {
  const pool = new ConcurrencyLimit(1);
  await expect(
    prismaProtection(pool, 100).query.$allOperations({
      args: 1,
      query: async () => {
        throw new Error("driver");
      },
    }),
  ).rejects.toThrow("driver");
  expect(pool.running).toBe(0);
});
