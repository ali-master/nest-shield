import { QuotaLedger } from "../engine/quotas.js";
import type { UsageMeter } from "../engine/quotas.js";
import { BudgetExceeded, identity } from "../engine/window.js";
import { BulkheadPolicy } from "./bulkhead.policy.js";
import type { BulkheadOptions } from "./bulkhead.policy.js";

export class TenantCapacity {
  private readonly tenants = new Map<string, { pool: BulkheadPolicy; ledger: QuotaLedger }>();
  constructor(
    reservations: Record<string, BulkheadOptions & { maxKeys: number }>,
    meter?: UsageMeter,
  ) {
    for (const [id, limits] of Object.entries(reservations)) {
      this.tenants.set(identity(id), {
        pool: new BulkheadPolicy(limits),
        ledger: new QuotaLedger(limits.maxKeys, meter),
      });
    }
  }

  async execute<T>(
    tenant: string,
    run: (ledger: QuotaLedger) => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    const reservation = this.tenants.get(identity(tenant));
    if (!reservation) throw new BudgetExceeded("unknown tenant");
    return reservation.pool.execute(() => run(reservation.ledger), signal);
  }
}
