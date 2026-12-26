import type { PolicyChannel } from "./distribution.js";
import { positive } from "./window.js";
export async function rollbackUnhealthy(
  channel: PolicyChannel,
  generation: number,
  window: { requests: number; errors: number },
  threshold: number,
  minSamples: number,
) {
  const { requests, errors } = window;
  if (
    !Number.isSafeInteger(requests) ||
    !Number.isSafeInteger(errors) ||
    errors < 0 ||
    errors > requests ||
    !(threshold > 0 && threshold <= 1)
  )
    throw new RangeError("Invalid error window");
  if (requests < positive(minSamples, "minSamples") || errors / requests < threshold) return false;
  const active = await channel.current();
  if (active.generation !== generation || !active.previous || active.version === active.previous)
    return false;
  await channel.publish(active.previous, generation);
  return true;
}
