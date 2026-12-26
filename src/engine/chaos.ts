import { setTimeout as wait } from "node:timers/promises";
import { getShieldSignal } from "./timeout.policy.js";
export function faultSequence(steps: readonly { delayMs?: number; error?: Error }[]) {
  const plan = steps.map(({ delayMs = 0, error }) => {
    if (!Number.isInteger(delayMs) || delayMs < 0 || delayMs > 2147483647)
      throw new RangeError("Invalid delay");
    return { delayMs, error };
  });
  let index = 0;
  return async function run<T>(dependency: () => Promise<T>, caller?: AbortSignal): Promise<T> {
    const signal = getShieldSignal(caller);
    signal?.throwIfAborted();
    const step = plan[index++];
    if (step?.delayMs) await wait(step.delayMs, undefined, { signal });
    signal?.throwIfAborted();
    if (step?.error) throw step.error;
    return dependency();
  };
}
