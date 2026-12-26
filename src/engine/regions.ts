import type { RedisState } from "../distributed/state.js";
import { DistributedQuotaLedger } from "./shared-quota.js";
import { DistributedConcurrency } from "./shared-pool.js";
import { identity, positive } from "./window.js";
export interface RegionLimits {
  globalSlots: number;
  regionSlots: number;
  globalUnits: number;
  regionUnits: number;
  windowMs: number;
  leaseMs?: number;
}
export class RegionalProtection {
  private readonly quota: DistributedQuotaLedger;
  private readonly global: DistributedConcurrency;
  private readonly local: DistributedConcurrency;
  private readonly limits: RegionLimits;
  constructor(
    state: RedisState,
    private readonly region: string,
    limits: RegionLimits,
  ) {
    identity(region);
    this.limits = { ...limits };
    for (const k of [
      "globalSlots",
      "regionSlots",
      "globalUnits",
      "regionUnits",
      "windowMs",
    ] as const)
      positive(limits[k], k);
    this.quota = new DistributedQuotaLedger(state);
    this.global = new DistributedConcurrency(state, limits.globalSlots, limits.leaseMs);
    this.local = new DistributedConcurrency(state, limits.regionSlots, limits.leaseMs);
  }
  async run<T>(tenant: string, units: number, work: (signal: AbortSignal) => Promise<T>) {
    identity(tenant);
    positive(units, "units");
    const { globalUnits, regionUnits, windowMs: period } = this.limits;
    return this.local.run(`region:${this.region}`, (local) =>
      this.global.run("all-regions", async (global) => {
        const signal = AbortSignal.any([local, global]);
        signal.throwIfAborted();
        await this.quota.consume(
          { tenant, operation: this.region },
          [
            { id: "world", by: ["tenant"], period, limit: globalUnits },
            { id: "region", by: ["tenant", "operation"], period, limit: regionUnits },
          ],
          units,
        );
        signal.throwIfAborted();
        return work(signal);
      }),
    );
  }
}
