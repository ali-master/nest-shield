import type { ConcurrencyLimit } from "./concurrency.js";
import { withTimeout } from "./timeout.policy.js";
export function mongoOperation<T>(
  limit: ConcurrencyLimit,
  maxTimeMS: number,
  run: (options: { maxTimeMS: number; signal: AbortSignal }) => PromiseLike<T>,
) {
  return withTimeout(maxTimeMS, (signal) =>
    limit.run("mongodb", async () => run({ maxTimeMS, signal })),
  );
}
