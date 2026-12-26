import { setTimeout as delay } from "node:timers/promises";
import type { DistributedIdempotency } from "./shared-idempotency.js";
import { BudgetExceeded, positive } from "./window.js";
export async function waitForDuplicate<T>(
  cache: DistributedIdempotency<T>,
  scope: string,
  key: string,
  fingerprint: string,
  work: Parameters<typeof cache.execute>[3],
  timeoutMs: number,
  signal?: AbortSignal,
) {
  const end = performance.now() + positive(timeoutMs, "timeoutMs");
  while (true) {
    signal?.throwIfAborted();
    let started = false;
    try {
      return await cache.execute(scope, key, fingerprint, (heartbeat) => {
        started = true;
        return work(heartbeat);
      });
    } catch (e) {
      if (started || !(e instanceof BudgetExceeded) || e.reason !== "operation in progress")
        throw e;
    }
    const left = end - performance.now();
    if (left <= 0) throw new BudgetExceeded("duplicate timeout");
    await delay(Math.min(25, left), undefined, { signal });
    if (performance.now() >= end) throw new BudgetExceeded("duplicate timeout");
  }
}
