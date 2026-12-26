import { Shield } from "./shield.decorator.js";
import type { ShieldOptions } from "./shield.decorator.js";
import { protectMethod } from "./operation.decorator.js";
import { BulkheadPolicy } from "../services/bulkhead.policy.js";
import { withTimeout } from "../services/timeout.policy.js";
import { TokenBucket } from "../engine/bucket.js";
import type { SettledReservations } from "../engine/settlement.js";
import type { ReserveLimit } from "../engine/reservation.js";
export interface ProtectOptions extends Omit<ShieldOptions, "rateLimit" | "bypass"> {
  rateLimit?: { algorithm: "token-bucket"; capacity: number; refill: number; intervalMs?: number };
  concurrency?: { limit: number } | { execute<T>(run: () => Promise<T>): Promise<T> };
  timeout?: number;
  quota?: {
    ledger: SettledReservations;
    limit: ReserveLimit;
    ttlMs: number;
    refundOnFailure: boolean;
  };
}
export function Protect({ rateLimit, concurrency, timeout, quota, ...shield }: ProtectOptions) {
  const wrap = protectMethod(() => {
    const bucket =
      rateLimit &&
      new TokenBucket(rateLimit.capacity, rateLimit.refill, rateLimit.intervalMs ?? 1000);
    const pool =
      concurrency &&
      ("limit" in concurrency
        ? new BulkheadPolicy({ maxConcurrent: concurrency.limit })
        : concurrency);
    return async <T>(run: () => Promise<T>) => {
      async function invoke() {
        bucket?.consume("method");
        const receipt = quota && (await quota.ledger.reserve(quota.limit, 1, quota.ttlMs));
        let ok = false;
        try {
          const result = await (timeout === undefined ? run() : withTimeout(timeout, run));
          ok = true;
          return result;
        } finally {
          if (quota && receipt)
            await quota.ledger.commit(receipt, ok || !quota.refundOnFailure ? 1 : 0);
        }
      }
      return pool ? pool.execute(invoke) : invoke();
    };
  });
  return function <T>(
    target: object,
    key: string | symbol,
    d: TypedPropertyDescriptor<(...args: any[]) => Promise<T>>,
  ) {
    wrap(target, key, d);
    Shield(shield)(target, key, d);
  };
}
