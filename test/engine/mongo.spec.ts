import { expect, it } from "vite-plus/test";
import { mongoOperation, ConcurrencyLimit } from "../../src/index.js";
it("hold permits until timed out queries settle", async () => {
  const limit = new ConcurrencyLimit(1);
  let finish!: () => void;
  const task = mongoOperation(limit, 10, async (opts) => {
    expect(opts.maxTimeMS).toBe(10);
    await new Promise<void>((r) => {
      finish = r;
    });
  });
  await expect(task).rejects.toThrow("Deadline");
  expect(limit.running).toBe(1);
  finish();
  await new Promise((r) => setImmediate(r));
  expect(limit.running).toBe(0);
  expect(await mongoOperation(limit, 500, async () => 1)).toBe(1);
});
