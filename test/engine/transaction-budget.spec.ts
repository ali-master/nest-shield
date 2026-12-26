import { expect, it } from "vite-plus/test";
import { TransactionBudget } from "../../src/index.js";
it("reject excess units and late results", async () => {
  let clock = 0;
  const b = new TransactionBudget(10, 2, 4, () => clock);
  await b.run(2, async () => 1);
  await expect(b.run(3, async () => 2)).rejects.toThrow("transaction budget");
  await b.run(2, async () => 1);
  await expect(b.run(1, async () => 1)).rejects.toThrow("transaction budget");
  const c = new TransactionBudget(1, 2, 3, () => clock);
  await expect(
    c.run(1, async () => {
      clock = 1;
    }),
  ).rejects.toThrow("transaction time");
});
