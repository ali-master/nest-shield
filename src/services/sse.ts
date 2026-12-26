import type { Observable } from "rxjs";
import { defer, finalize, takeUntil, timer } from "rxjs";
import type { ConcurrencyLimit } from "../engine/concurrency.js";
import { positive } from "../engine/window.js";

export function boundedEvents<T>(
  pool: ConcurrencyLimit,
  key: string,
  lifetimeMs: number,
  open: () => Observable<T>,
) {
  if (positive(lifetimeMs, "lifetimeMs") > 2147483647) throw new RangeError("Invalid lifetime");
  return defer(() => {
    const release = pool.acquire(key);
    return defer(open).pipe(takeUntil(timer(lifetimeMs)), finalize(release));
  });
}
