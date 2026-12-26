import { ShieldTimeoutException } from "../core/exceptions.js";
import { runWithDeadline } from "../engine/timeout.policy.js";
export { getShieldSignal, operationSignal } from "../engine/timeout.policy.js";

export function withTimeout<T>(
  timeoutMs: number,
  run: (signal: AbortSignal) => Promise<T>,
  caller?: AbortSignal,
) {
  return runWithDeadline(timeoutMs, run, caller, () => new ShieldTimeoutException());
}
