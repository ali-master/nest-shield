import { setTimeout as wait } from "node:timers/promises";
import { FairQueue } from "./fair-queue.js";
import { positive } from "./window.js";
export class LeakyBucket {
  private readonly queue: FairQueue;
  private next = 0;
  constructor(
    private readonly intervalMs: number,
    maxPending = 1000,
  ) {
    if (positive(intervalMs, "intervalMs") > 2147483647) throw new RangeError("Invalid interval");
    this.queue = new FairQueue(1, maxPending);
  }
  async run<T>(work: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    const slot = await this.queue.run(
      "outgoing",
      async () => {
        while (performance.now() < this.next)
          await wait(Math.ceil(this.next - performance.now()), undefined, { signal });
        signal?.throwIfAborted();
        this.next = performance.now() + this.intervalMs;
        return { value: work() };
      },
      signal,
    );
    return slot.value;
  }
}
