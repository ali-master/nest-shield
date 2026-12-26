import type { ConcurrencyLimit } from "./concurrency.js";
import type { WindowBudget } from "./window.js";
import { identity, positive } from "./window.js";
import { withTimeout } from "./timeout.policy.js";

export interface OutboundLimits {
  key: string;
  pool: ConcurrencyLimit;
  budget?: WindowBudget;
  timeoutMs: number;
}
export function protectedFetch(
  options: OutboundLimits,
  transport: typeof fetch = globalThis.fetch,
) {
  const { key, pool, timeoutMs, budget } = options;
  identity(key);
  positive(timeoutMs, "timeoutMs");
  return (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const caller = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    return withTimeout(
      timeoutMs,
      (signal) =>
        pool.run(key, async () => {
          budget?.consume(key);
          return transport(input, { ...init, signal });
        }),
      caller,
    );
  };
}
