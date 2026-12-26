import type { ConcurrencyLimit } from "./concurrency.js";
import { positive } from "./window.js";
export async function jetstreamWork<T>(
  limit: ConcurrencyLimit,
  msg: { working(): void; ack(): void; nak(delay: number): void },
  heartbeatMs: number,
  run: () => Promise<T>,
) {
  if (positive(heartbeatMs, "heartbeatMs") > 2147483647) throw new RangeError("Invalid heartbeat");
  let release: () => void;
  try {
    release = limit.acquire("jetstream");
  } catch (error) {
    msg.nak(heartbeatMs);
    throw error;
  }
  let issue: unknown;
  const timer = setInterval(() => {
    try {
      msg.working();
    } catch (error) {
      issue = error;
    }
  }, heartbeatMs);
  try {
    const result = await run();
    if (issue) throw issue;
    msg.ack();
    return result;
  } catch (error) {
    msg.nak(heartbeatMs);
    throw error;
  } finally {
    clearInterval(timer);
    release();
  }
}
