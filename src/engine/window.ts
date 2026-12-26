export function positive(value: number, name: string) {
  if (!Number.isSafeInteger(value) || value < 1)
    throw new RangeError(`${name} must be a positive safe integer`);
  return value;
}

export function identity(value: string) {
  if (typeof value !== "string" || !value.trim() || value.length > 1024)
    throw new TypeError("Invalid identity");
  return value;
}

export interface WindowLimit {
  limit: number;
  windowMs: number;
  maxKeys?: number;
}

export class BudgetExceeded extends Error {
  constructor(
    public readonly reason: string,
    public readonly retryAfterMs?: number,
  ) {
    super(`Budget exceeded: ${reason}`);
  }
}

/** Fixed windows in creation order. Never evict active quotas to make room. */
export class WindowBudget {
  private readonly entries = new Map<string, { used: number; end: number }>();
  private readonly duration: number;
  private readonly capacity: number;
  readonly limit: number;

  constructor(
    options: WindowLimit,
    private readonly reason: string,
  ) {
    this.limit = positive(options.limit, "limit");
    this.duration = positive(options.windowMs, "windowMs");
    this.capacity = positive(options.maxKeys ?? 10000, "maxKeys");
  }

  consume(key: string, units = 1) {
    positive(units, "units");
    const now = Date.now();
    for (const [id, entry] of this.entries) {
      if (entry.end > now) break;
      this.entries.delete(id);
    }
    const current = this.entries.get(key);
    if (!current && this.entries.size >= this.capacity) throw new BudgetExceeded("capacity");
    const entry = current ?? { used: 0, end: now + this.duration };
    if (units > this.limit - entry.used) throw new BudgetExceeded(this.reason, entry.end - now);
    entry.used += units;
    this.entries.set(key, entry);
    return this.limit - entry.used;
  }
}
