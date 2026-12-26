import type { RedisState } from "../distributed/state.js";
import { BudgetExceeded, identity, positive } from "./window.js";
import { randomUUID } from "node:crypto";
interface Holder {
  owner: string;
  end: number;
}
export class DistributedLeases {
  constructor(
    private readonly state: RedisState,
    readonly ttlMs: number,
    private readonly capacity = 1,
  ) {
    positive(ttlMs, "ttlMs");
    positive(capacity, "capacity");
  }
  async acquire(resource: string) {
    const ids = [identity(resource)];
    const owner = randomUUID();
    const fence = await this.state.update("leases", ids, ([item], now) => {
      const row = (item as
        | { sequence: number; capacity: number; holders: Holder[] }
        | undefined) ?? { sequence: 0, capacity: this.capacity, holders: [] };
      if (row.capacity !== this.capacity) throw new RangeError("Lease capacity mismatch");
      const holders = row.holders.filter((h) => h.end > now);
      if (holders.length >= this.capacity)
        throw new BudgetExceeded("leases", Math.min(...holders.map((h) => h.end)) - now);
      const sequence = positive(row.sequence + 1, "sequence");
      holders.push({ owner, end: positive(now + this.ttlMs, "expiry") });
      return {
        result: sequence,
        writes: [{ value: { sequence, capacity: this.capacity, holders } }],
      };
    });
    const change = (renew: boolean) =>
      this.state.update("leases", ids, ([item], now) => {
        const row = item as { holders: Holder[] } | undefined;
        const current = row?.holders.find((h) => h.owner === owner && h.end > now);
        if (!current || !row) return { result: false };
        if (renew) current.end = positive(now + this.ttlMs, "expiry");
        else row.holders = row.holders.filter((h) => h !== current);
        return { result: true, writes: [{ value: row }] };
      });
    return { fence, renew: () => change(true), release: () => change(false) };
  }
}
