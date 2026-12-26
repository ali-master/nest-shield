import { AsyncLocalStorage } from "node:async_hooks";
import { queryFingerprint } from "./fingerprint.js";
import { positive } from "./window.js";
export class RepeatedQueries {
  private readonly context = new AsyncLocalStorage<Map<string, number>>();
  constructor(
    readonly threshold: number,
    private readonly warn: (id: string, count: number) => void,
    readonly maxShapes = 512,
  ) {
    positive(threshold, "threshold");
    positive(maxShapes, "maxShapes");
  }
  run<T>(fn: () => T) {
    return this.context.run(new Map(), fn);
  }
  observe(sql: string) {
    const seen = this.context.getStore();
    if (!seen) return;
    const id = queryFingerprint(sql);
    if (!seen.has(id) && seen.size >= this.maxShapes) return;
    const count = (seen.get(id) ?? 0) + 1;
    seen.set(id, count);
    if (count === this.threshold) this.warn(id, count);
  }
}
