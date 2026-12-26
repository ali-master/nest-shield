import { AsyncLocalStorage } from "node:async_hooks";
import { withTimeout } from "./timeout.policy.js";
import { positive } from "./window.js";
const deadlines = new AsyncLocalStorage<number>();
export function deadlineHeaders() {
  const end = deadlines.getStore();
  if (end === undefined) throw new Error("Missing deadline");
  return { "x-shield-deadline": String(end) };
}
export function withRequestDeadline<T>(
  maximumMs: number,
  header: string | undefined,
  work: (signal: AbortSignal) => Promise<T>,
) {
  const now = Date.now();
  if (header !== undefined && (!/^\d+$/.test(header) || !Number.isSafeInteger(Number(header))))
    throw new TypeError("Invalid deadline");
  const end = Math.min(
    now + positive(maximumMs, "maximumMs"),
    deadlines.getStore() ?? Infinity,
    header === undefined ? Infinity : Number(header),
  );
  if (end <= now) throw new DOMException("Deadline expired", "TimeoutError");
  return deadlines.run(end, () => withTimeout(end - now, work));
}
