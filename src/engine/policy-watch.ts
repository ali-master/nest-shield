import type { PolicyChannel } from "./distribution.js";
import { positive } from "./window.js";
export async function watchPolicy(
  channel: PolicyChannel,
  subscribe: (notify: () => void) => Promise<() => void>,
  apply: Parameters<PolicyChannel["sync"]>[0],
  onError: (error: unknown) => void,
  intervalMs = 30000,
) {
  positive(intervalMs, "interval");
  let closed = false;
  const sync = () =>
    channel.sync((r) => {
      if (!closed) apply(r);
    });
  const notify = () => {
    if (!closed) void sync().catch(onError);
  };
  const unsubscribe = await subscribe(notify);
  try {
    await sync();
  } catch (error) {
    closed = true;
    unsubscribe();
    throw error;
  }
  const timer = setInterval(notify, intervalMs);
  timer.unref();
  return () => {
    closed = true;
    clearInterval(timer);
    unsubscribe();
  };
}
