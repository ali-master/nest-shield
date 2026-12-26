import { expect, it } from "vite-plus/test";
import { ConcurrencyLimit, withPgClient } from "../../src/index.js";
it("release on errors and reject excess checkouts", async () => {
  const limit = new ConcurrencyLimit(1);
  let releases = 0;
  const pool = {
    connect: async () => ({
      release() {
        releases++;
      },
    }),
  };
  await expect(
    withPgClient(limit, pool, async () => {
      await expect(withPgClient(limit, pool, async () => 1)).rejects.toThrow("concurrency");
      throw Error("query");
    }),
  ).rejects.toThrow("query");
  expect(releases).toBe(1);
  expect(limit.running).toBe(0);
});
