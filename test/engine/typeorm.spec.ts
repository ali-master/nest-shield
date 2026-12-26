import { it, expect, vi } from "vite-plus/test";
import { DataSource } from "typeorm";
import { ConcurrencyLimit, withQueryRunner, BudgetExceeded } from "../../src/index.js";
it("guards an actual TypeORM query and releases after failures", async () => {
  const db = await new DataSource({ type: "sqljs" }).initialize();
  const pool = new ConcurrencyLimit(1);
  try {
    const results = await withQueryRunner(pool, db, async (runner) => {
      await expect(withQueryRunner(pool, db, async () => 1)).rejects.toBeInstanceOf(BudgetExceeded);
      return runner.query("SELECT 42 AS value");
    });
    expect(results).toEqual([{ value: 42 }]);
    await expect(
      withQueryRunner(pool, db, async () => {
        throw new Error("failed");
      }),
    ).rejects.toThrow("failed");
    expect(pool.running).toBe(0);
  } finally {
    await db.destroy();
  }
});
it("releases a runner after a connection error", async () => {
  const release = vi.fn<() => Promise<void>>(async () => {});
  const pool = new ConcurrencyLimit(1);
  const db = {
    createQueryRunner: () => ({
      connect: async () => {
        throw new Error("offline");
      },
      release,
    }),
  };
  await expect(withQueryRunner(pool, db, async () => 1)).rejects.toThrow("offline");
  expect(release).toHaveBeenCalledOnce();
  expect(pool.running).toBe(0);
});
