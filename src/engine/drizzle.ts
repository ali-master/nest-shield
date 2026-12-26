import type { ConcurrencyLimit } from "./concurrency.js";
import { positive, BudgetExceeded, identity } from "./window.js";
export function drizzleQuery<T>(
  limit: ConcurrencyLimit,
  operation: string,
  cost: number,
  allow: (operation: string, cost: number) => boolean | Promise<boolean>,
  build: () => { execute(): PromiseLike<T> },
) {
  return limit.run(identity(operation), async () => {
    if ((await allow(operation, positive(cost, "cost"))) !== true)
      throw new BudgetExceeded("drizzle");
    return build().execute();
  });
}
