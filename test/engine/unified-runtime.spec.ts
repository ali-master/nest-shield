import { expect, it } from "vite-plus/test";
import {
  UnifiedRuntime,
  QuotaLedger,
  DistributedQuotaLedger,
  PolicyBook,
} from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover unified runtime behavior", async () => {
  const [state, peer] = redisPair();
  const book = new PolicyBook({ rules: [{ id: "x", by: ["user"], limit: 1, period: 60000 }] });
  for (const ledger of [new QuotaLedger(), new DistributedQuotaLedger(state)]) {
    const r = new UnifiedRuntime(book, ledger);
    expect((await r.admit({ user: "a" })).usage[0].used).toBe(1);
    await expect(r.admit({ user: "a" })).rejects.toThrow("Budget");
  }
  await expect(
    new UnifiedRuntime(book, new DistributedQuotaLedger(peer)).admit({ user: "a" }),
  ).rejects.toThrow("Budget");
});
