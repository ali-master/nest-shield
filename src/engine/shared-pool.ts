import type { RedisState } from "../distributed/state.js";
import { DistributedLeases } from "./leases.js";
export class DistributedConcurrency {
  private readonly leases: DistributedLeases;
  constructor(state: RedisState, limit: number, ttlMs = 30000) {
    if (ttlMs < 30 || ttlMs > 2147483647) throw new RangeError("Invalid lease duration");
    this.leases = new DistributedLeases(state, ttlMs, limit);
  }
  async run<T>(resource: string, work: (signal: AbortSignal) => Promise<T>) {
    const lease = await this.leases.acquire(resource);
    const controller = new AbortController();
    let pending: Promise<void> | undefined;
    const timer = setInterval(
      () => {
        if (pending || controller.signal.aborted) return;
        pending = lease
          .renew()
          .then((active) => {
            if (!active) controller.abort(new Error("Lease expired"));
          })
          .catch((error) => controller.abort(error))
          .finally(() => {
            pending = undefined;
          });
      },
      Math.floor(this.leases.ttlMs / 3),
    );
    let result: T;
    try {
      result = await work(controller.signal);
    } finally {
      clearInterval(timer);
      await pending;
      if (!(await lease.release())) controller.abort(new Error("Lease expired"));
    }
    controller.signal.throwIfAborted();
    return result;
  }
}
