import type { MonoTypeOperatorFunction } from "rxjs";
import { defer, finalize, timeout } from "rxjs";
import type { OutboundLimits } from "../engine/fetch.js";
import { positive } from "../engine/window.js";

export function shieldHttp<T>({
  key,
  pool,
  timeoutMs,
  budget,
}: OutboundLimits): MonoTypeOperatorFunction<T> {
  if (positive(timeoutMs, "timeoutMs") > 2147483647) throw new RangeError("Invalid timeout");
  return (source) =>
    defer(() => {
      const release = pool.acquire(key);
      return defer(() => {
        budget?.consume(key);
        return source;
      }).pipe(timeout({ first: timeoutMs }), finalize(release));
    });
}
