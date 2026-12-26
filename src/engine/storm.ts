import { AsyncLocalStorage } from "node:async_hooks";
import { positive } from "./window.js";
export class RetryStormGuard {
  private readonly chain = new AsyncLocalStorage<{ left: number }>();
  constructor(
    private readonly perRequest: number,
    private readonly shared: { tryAcquire(): boolean | Promise<boolean> },
  ) {
    positive(perRequest, "perRequest");
  }
  run<T>(fn: () => T): T {
    return this.chain.getStore() ? fn() : this.chain.run({ left: this.perRequest }, fn);
  }
  async tryAcquire() {
    const current = this.chain.getStore();
    if (!current || current.left <= 0) return false;
    current.left--;
    return this.shared.tryAcquire();
  }
}
