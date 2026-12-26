import { ExpiringMap } from "./expiry.js";
import { identity, positive } from "./window.js";

export class StaleFallback<T> {
  private readonly cache: ExpiringMap<T>;
  constructor(
    private readonly maxAgeMs: number,
    private readonly unavailable: (error: unknown) => boolean,
    capacity = 1000,
  ) {
    positive(maxAgeMs, "maxAgeMs");
    this.cache = new ExpiringMap(capacity);
  }
  async read(scope: string, key: string, load: () => Promise<T>, eligible: (value: T) => boolean) {
    const id = JSON.stringify([identity(scope), identity(key)]);
    let value: T;
    try {
      value = await load();
    } catch (error) {
      if (!this.unavailable(error)) throw error;
      const cached = this.cache.get(id);
      if (cached === undefined || !eligible(structuredClone(cached))) throw error;
      return { value: structuredClone(cached), stale: true };
    }
    if (eligible(value)) this.cache.set(id, structuredClone(value), Date.now() + this.maxAgeMs);
    else this.cache.delete(id);
    return { value, stale: false };
  }
}
