import { expect, it } from "vite-plus/test";
import { SequelizeProtection, ConcurrencyLimit } from "../../src/index.js";
it("propagate transaction failures to the driver", async () => {
  const guard = new SequelizeProtection(new ConcurrencyLimit(1));
  let rolled = false;
  const db = {
    async transaction(fn: (tx: number) => Promise<number>) {
      try {
        return await fn(42);
      } catch (error) {
        rolled = true;
        throw error;
      }
    },
  };
  await expect(
    guard.transaction(db, async (tx) => {
      expect(tx).toBe(42);
      throw Error("failed");
    }),
  ).rejects.toThrow("failed");
  expect(rolled).toBe(true);
  expect(await guard.query(async () => 4)).toBe(4);
});
