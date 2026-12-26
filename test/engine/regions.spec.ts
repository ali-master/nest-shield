import { expect, it } from "vite-plus/test";
import { RegionalProtection, BudgetExceeded } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("coordinates regions", async () => {
  const [x, y] = redisPair();
  const limits = {
    globalSlots: 1,
    regionSlots: 1,
    globalUnits: 3,
    regionUnits: 2,
    windowMs: 60000,
  };
  const east = new RegionalProtection(x, "east", limits),
    west = new RegionalProtection(y, "west", limits);
  const task = async () => 1;
  await east.run("a", 2, async () => {
    await expect(west.run("b", 1, task)).rejects.toBeInstanceOf(BudgetExceeded);
  });
  await expect(east.run("a", 1, task)).rejects.toBeInstanceOf(BudgetExceeded);
  expect(await west.run("a", 1, task)).toBe(1);
  await expect(west.run("a", 1, task)).rejects.toBeInstanceOf(BudgetExceeded);
  expect(await west.run("b", 1, task)).toBe(1);
});
