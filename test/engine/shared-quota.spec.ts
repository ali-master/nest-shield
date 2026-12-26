import { expect, it } from "vite-plus/test";
import {
  DistributedQuotaLedger,
  BudgetExceeded,
  RedisState,
  StorageUnavailable,
} from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
const rules = [
  { id: "global", limit: 10, period: 60000, by: ["tenant"] as const },
  { id: "user", limit: 4, period: "daily" as const, by: ["user"] as const },
];
it.skipIf(!port)("charges only accepted multidimensional reservations across clients", async () => {
  const [a, b] = redisPair();
  const clients = [a, b].map((s) => new DistributedQuotaLedger(s));
  const charge = (i: number, user: string, units = 1) =>
    clients[i % 2].consume({ tenant: "org", user }, rules, units);
  const settled = await Promise.allSettled(Array.from({ length: 24 }, (_, i) => charge(i, "a")));
  expect(settled.filter((r) => r.status === "fulfilled")).toHaveLength(4);
  await charge(0, "b", 4);
  expect((await charge(1, "c", 2))[0].used).toBe(10);
  await expect(charge(0, "d")).rejects.toBeInstanceOf(BudgetExceeded);
});
it("distinguishes unavailable storage from a denial", async () => {
  const ledger = new DistributedQuotaLedger(
    new RedisState(
      {
        eval: async () => {
          throw new Error("offline");
        },
      },
      "api",
    ),
  );
  await expect(ledger.consume({ tenant: "t", user: "u" }, rules)).rejects.toBeInstanceOf(
    StorageUnavailable,
  );
});
