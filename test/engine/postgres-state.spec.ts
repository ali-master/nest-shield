import { expect, it } from "vite-plus/test";
import {
  postgresState,
  DistributedIdempotency,
  DistributedQuotaLedger,
  SettledReservations,
} from "../../src/index.js";
import { Pool } from "pg";
it.skipIf(!process.env.SHIELD_TEST_PG_URL)("race postgres updates", async () => {
  const p = new Pool({ connectionString: process.env.SHIELD_TEST_PG_URL });
  try {
    const ns = crypto.randomUUID(),
      s = await postgresState(p, ns),
      b = await postgresState(p, ns);
    const calls = await Promise.allSettled(
      [s, b].map((db) =>
        new DistributedQuotaLedger(db).consume({ user: "x" }, [
          { id: "r", limit: 1, period: 60000, by: ["user"] },
        ]),
      ),
    );
    expect(calls.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const r = new SettledReservations(s);
    await r.refund(await r.reserve({ key: "x", limit: 1, windowMs: 60000 }, 1, 5000));
    for (const [i, state] of [s, b].entries())
      expect(
        await new DistributedIdempotency<number>(state, 5000).execute("s", "x", "f", async () => i),
      ).toBe(0);
  } finally {
    await p.end();
  }
});
