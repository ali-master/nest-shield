import { z } from "zod";
import { QuotaLedger } from "./quotas.js";
import { positive } from "./window.js";
const int = z.int().nonnegative();
const snapshot = z.strictObject({
  version: z.literal(1),
  rows: z.array(
    z.tuple([
      z.string().min(1),
      z.strictObject({
        rule: z.string().min(1),
        used: int,
        limit: int,
        resetAt: int,
        carried: int,
        overage: int,
        chargedOverage: int,
        expires: int,
        eligible: int,
      }),
    ]),
  ),
});
export class RestorableLedger extends QuotaLedger {
  constructor(private readonly capacity = 10000) {
    super(positive(capacity, "capacity"));
  }
  snapshot(): z.infer<typeof snapshot> {
    return structuredClone({ version: 1 as const, rows: [...this.counters] });
  }
  restore(input: unknown) {
    const { rows } = snapshot.parse(input);
    if (rows.length > this.capacity || new Map(rows).size !== rows.length)
      throw new RangeError("Invalid snapshot capacity");
    const now = Date.now();
    for (const [key, r] of rows) {
      const parsed = JSON.parse(key);
      if (
        !Array.isArray(parsed) ||
        parsed[0] !== r.rule ||
        r.expires < r.resetAt ||
        !r.limit ||
        r.overage !== Math.max(0, r.used - r.limit) ||
        r.chargedOverage > r.overage
      )
        throw new Error("Inconsistent counter");
    }
    this.counters.clear();
    for (const [key, row] of rows) if (row.expires > now) this.counters.set(key, row);
  }
}
