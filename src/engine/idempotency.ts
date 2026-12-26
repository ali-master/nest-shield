import { BudgetExceeded, identity, positive } from "./window.js";

interface Entry<T> {
  fingerprint: string;
  expires: number;
  work: Promise<T>;
}

/** Keys are scoped to an authorized principal and operation. Never evict running work. */
export class IdempotencyStore<T> {
  private readonly rows = new Map<string, Entry<T>>();
  constructor(
    private readonly ttlMs: number,
    private readonly capacity = 1000,
  ) {
    positive(ttlMs, "ttlMs");
    positive(capacity, "capacity");
  }
  async execute(
    scope: string,
    key: string,
    fingerprint: string,
    run: () => Promise<T>,
    retain: (result: T) => boolean = () => true,
  ): Promise<T> {
    const id = JSON.stringify([identity(scope), identity(key)]);
    identity(fingerprint);
    const now = Date.now();
    for (const [k, row] of this.rows) if (row.expires <= now) this.rows.delete(k);
    let current = this.rows.get(id);
    if (current && current.fingerprint !== fingerprint) throw new Error("Idempotency key conflict");
    if (!current) {
      if (this.rows.size >= this.capacity) throw new BudgetExceeded("idempotency capacity");
      const entry: Entry<T> = {
        fingerprint,
        expires: Infinity,
        work: Promise.resolve()
          .then(run)
          .then((result) => {
            const copy = structuredClone(result);
            if (retain(copy) === true) entry.expires = Date.now() + this.ttlMs;
            else this.rows.delete(id);
            return copy;
          })
          .catch((error) => {
            this.rows.delete(id);
            throw error;
          }),
      };
      this.rows.set(id, entry);
      current = entry;
    }
    return structuredClone(await current.work);
  }
}
