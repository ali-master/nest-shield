import { BudgetExceeded, identity, positive } from "./window.js";

interface Job {
  start: () => void;
}
export class FairQueue {
  private readonly queues = new Map<string, Job[]>();
  private last?: string;
  private active = 0;
  private waiting = 0;
  constructor(
    private readonly slots: number,
    private readonly capacity = 1000,
    private readonly perKey = capacity,
  ) {
    positive(slots, "slots");
    positive(capacity, "capacity");
    positive(perKey, "perKey");
  }
  async run<T>(key: string, work: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    signal?.throwIfAborted();
    const queue = this.queues.get(identity(key)) ?? [];
    if (this.waiting >= this.capacity || queue.length >= this.perKey)
      throw new BudgetExceeded("queue capacity");
    await new Promise<void>((resolve, reject) => {
      let job: Job;
      const abort = () => {
        const index = queue.indexOf(job);
        if (index < 0) return;
        queue.splice(index, 1);
        this.waiting--;
        if (!queue.length) this.queues.delete(key);
        reject(signal?.reason);
      };
      job = {
        start: () => {
          signal?.removeEventListener("abort", abort);
          resolve();
        },
      };
      queue.push(job);
      this.queues.set(key, queue);
      this.waiting++;
      signal?.addEventListener("abort", abort, { once: true });
      this.dispatch();
    });
    try {
      signal?.throwIfAborted();
      return await work();
    } finally {
      this.active--;
      this.dispatch();
    }
  }
  private dispatch() {
    while (this.active < this.slots && this.queues.size) {
      const keys = this.queues.keys();
      let key = keys.next().value!;
      if (key === this.last && this.queues.size > 1) key = keys.next().value!;
      const queue = this.queues.get(key)!;
      const job = queue.shift()!;
      this.queues.delete(key);
      if (queue.length) this.queues.set(key, queue);
      this.last = key;
      this.waiting--;
      this.active++;
      job.start();
    }
  }
}
