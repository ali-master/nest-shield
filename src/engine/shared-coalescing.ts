import { DistributedIdempotency } from "./shared-idempotency.js";
import { waitForDuplicate } from "./duplicate-wait.js";
import type { RedisState } from "../distributed/state.js";
import { identity } from "./window.js";
export function coalesceAcross<T>(
  state: RedisState,
  scope: string,
  key: string,
  load: () => Promise<T>,
  waitMs = 5000,
  retainMs = 100,
) {
  return waitForDuplicate(
    new DistributedIdempotency<T>(state, retainMs, waitMs),
    "coalesce",
    JSON.stringify([identity(scope), identity(key)]),
    "read",
    load,
    waitMs,
  );
}
