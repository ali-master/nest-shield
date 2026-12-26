import type { ConcurrencyLimit } from "./concurrency.js";
import { positive } from "./window.js";
import { withTimeout } from "./timeout.policy.js";
export function prismaProtection(pool: ConcurrencyLimit, timeoutMs: number) {
  positive(timeoutMs, "timeoutMs");
  if (timeoutMs > 2147483647) throw new RangeError("Invalid timeoutMs");
  return {
    name: "nestshield",
    query: {
      $allOperations<A, R>({
        model,
        args,
        query,
      }: {
        model?: string;
        args: A;
        query: (args: A) => PromiseLike<R>;
      }) {
        return withTimeout(timeoutMs, () => pool.run(model ?? "$raw", async () => query(args)));
      },
    },
  };
}
