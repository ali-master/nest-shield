import { BudgetExceeded } from "./window.js";
import { getShieldSignal } from "./timeout.policy.js";
import { ConfigurationException } from "./errors.js";

export interface BulkheadOptions {
  maxConcurrent: number;
  /** Maximum waiting calls. Defaults to immediate rejection when full. */
  maxQueue?: number;
}

/** One FIFO pool per dependency. A slot transfers directly to the oldest waiter. */
export class BulkheadPolicy {
  private active = 0;
  private readonly queue: Array<() => void> = [];
  private readonly capacity: number;
  private readonly maxQueue: number;

  constructor({ maxConcurrent, maxQueue = 0 }: BulkheadOptions) {
    if (
      !Number.isSafeInteger(maxConcurrent) ||
      maxConcurrent < 1 ||
      !Number.isSafeInteger(maxQueue) ||
      maxQueue < 0
    ) {
      throw new ConfigurationException(
        "Bulkhead requires a positive integer capacity and a non-negative integer queue size",
      );
    }
    this.capacity = maxConcurrent;
    this.maxQueue = maxQueue;
  }

  protected full(): Error {
    return new BudgetExceeded("Bulkhead is full");
  }

  async execute<T>(run: () => Promise<T>, caller?: AbortSignal): Promise<T> {
    const signal = getShieldSignal(caller);
    signal?.throwIfAborted();
    if (this.active < this.capacity) {
      this.active++;
    } else {
      if (this.queue.length >= this.maxQueue) throw this.full();
      let cancel: (() => void) | undefined;
      try {
        await new Promise<void>((resolve, reject) => {
          this.queue.push(resolve);
          if (!signal) return;
          cancel = () => {
            const index = this.queue.indexOf(resolve);
            if (index < 0) return;
            this.queue.splice(index, 1);
            reject(signal.reason);
          };
          signal.addEventListener("abort", cancel, { once: true });
        });
      } finally {
        if (cancel) signal?.removeEventListener("abort", cancel);
      }
    }
    try {
      signal?.throwIfAborted();
      return await run();
    } finally {
      const next = this.queue.shift();
      if (next) next();
      else this.active--;
    }
  }
}
