import { expect, it } from "vite-plus/test";
import { drizzleQuery, ConcurrencyLimit } from "../../src/index.js";
it("deny before executing lazy queries", async () => {
  const limit = new ConcurrencyLimit(1);
  let built = 0;
  const run = (cost: number) =>
    drizzleQuery(
      limit,
      "orders",
      cost,
      (_, n) => n < 5,
      () => {
        built++;
        return { execute: async () => 1 };
      },
    );
  await expect(run(5)).rejects.toThrow("drizzle");
  expect(built).toBe(0);
  expect(await run(4)).toBe(1);
  expect(limit.running).toBe(0);
});
