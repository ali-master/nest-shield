import { positive } from "./window.js";
export function queueTimeout(
  maxMs: number,
  remainingMs: number,
  serviceMs: number,
  slots: number,
  ahead: number,
) {
  positive(maxMs, "max");
  positive(serviceMs, "service");
  if (![remainingMs, slots, ahead].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new RangeError("Invalid queue sample");
  const available = Math.min(maxMs, remainingMs - serviceMs);
  return slots && available >= Math.ceil(ahead / slots) * serviceMs ? available : 0;
}
