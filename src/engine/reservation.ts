import { releaseExpired } from "./recover-holds.js";
import type { RedisState } from "../distributed/state.js";
import { BudgetExceeded, identity, positive } from "./window.js";
export type AtomicState = Pick<RedisState, "update">;
export interface ReserveLimit {
  key: string;
  limit: number;
  windowMs: number;
}
export interface Balance {
  used: number;
  until: number;
  holds: { token: string; count: number; units: number; expiry: number }[];
}
export class Reservations {
  constructor(protected readonly state: AtomicState) {}
  reserve(limit: ReserveLimit, units: number, ttl: number) {
    return this.hold([limit], units, ttl);
  }
  protected hold(limits: readonly ReserveLimit[], units: number, ttl: number) {
    positive(units, "units");
    positive(ttl, "ttl");
    const token = crypto.randomUUID(),
      keys = limits.map((l) => identity(l.key));
    if (!keys.length || keys.length !== new Set(keys).size) throw new RangeError("Invalid limits");
    return this.state.update("holds", keys, (values, now) => {
      const expiry = now + ttl;
      const writes = limits.map(({ limit, windowMs }, i) => {
        const row = (values[i] as Balance | undefined) ?? {
          used: 0,
          until: now + positive(windowMs, "window"),
          holds: [],
        };
        releaseExpired(row, now);
        if (expiry > row.until || row.used + units > positive(limit, "limit"))
          throw new BudgetExceeded("reservation", row.until - now);
        row.used += units;
        row.holds.push({ token, count: keys.length, units, expiry });
        return { value: row, until: row.until };
      });
      return { writes, result: { token, keys, expiry } };
    });
  }
}
