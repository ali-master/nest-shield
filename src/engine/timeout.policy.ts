import { AsyncLocalStorage } from "node:async_hooks";
import { ConfigurationException } from "./errors.js";

export const operationSignal = new AsyncLocalStorage<AbortSignal>();

/** Combine an optional caller signal with the enclosing operation's deadline. */
export function getShieldSignal(caller?: AbortSignal): AbortSignal | undefined {
  const parent = operationSignal.getStore();
  if (!parent || !caller || parent === caller) return parent ?? caller;
  return AbortSignal.any([parent, caller]);
}

/** Bound the caller's wait and notify cooperating I/O of cancellation. */
export function withTimeout<T>(
  timeoutMs: number,
  run: (signal: AbortSignal) => Promise<T>,
  caller?: AbortSignal,
) {
  return runWithDeadline(
    timeoutMs,
    run,
    caller,
    () => new DOMException("Deadline exceeded", "TimeoutError"),
  );
}

export async function runWithDeadline<T>(
  timeoutMs: number,
  run: (signal: AbortSignal) => Promise<T>,
  caller: AbortSignal | undefined,
  timeoutError: () => Error,
): Promise<T> {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2_147_483_647) {
    throw new ConfigurationException("Timeout must be a positive integer up to 2147483647 ms");
  }
  const parent = getShieldSignal(caller);
  parent?.throwIfAborted();
  const controller = new AbortController();
  const signal = parent ? AbortSignal.any([parent, controller.signal]) : controller.signal;
  const timer = setTimeout(() => controller.abort(timeoutError()), timeoutMs);
  let onAbort: () => void;
  const cancelled = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    return await Promise.race([cancelled, operationSignal.run(signal, async () => run(signal))]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onAbort!);
  }
}
