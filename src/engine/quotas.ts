import { BudgetExceeded, identity, positive } from "./window.js";

export interface QuotaSubject {
  organization?: string;
  team?: string;
  ip?: string;
  user?: string;
  tenant?: string;
  apiKey?: string;
}
export interface QuotaRule {
  id: string;
  by: readonly (keyof QuotaSubject)[];
  limit: number;
  period: number;
}
export interface QuotaUsage {
  rule: string;
  used: number;
  limit: number;
  resetAt: number;
}

function quotaKey(rule: QuotaRule, subject: QuotaSubject) {
  identity(rule.id);
  if (!rule.by.length || new Set(rule.by).size !== rule.by.length)
    throw new TypeError("Invalid dimensions");
  return JSON.stringify([
    rule.id,
    rule.period,
    ...rule.by.map((dim) => [dim, identity(subject[dim] ?? "")]),
  ]);
}

/** A synchronous reservation commits every matching counter or none of them. */
export class QuotaLedger {
  private readonly counters = new Map<string, QuotaUsage>();
  constructor(private readonly maxKeys = 10000) {
    positive(maxKeys, "maxKeys");
  }

  consume(subject: QuotaSubject, rules: readonly QuotaRule[], units = 1): QuotaUsage[] {
    positive(units, "units");
    if (!rules.length || new Set(rules.map((rule) => rule.id)).size !== rules.length)
      throw new TypeError("Expected distinct quota rules");
    const now = Date.now();
    const pending = new Map<string, QuotaUsage>();
    let added = 0;
    let rejected: BudgetExceeded | undefined;
    for (const rule of rules) {
      const key = quotaKey(rule, subject);
      const previous = this.counters.get(key);
      if (!previous) added++;
      const current = previous && previous.resetAt > now ? previous : undefined;
      const period = positive(rule.period, "period");
      const resetAt = current?.resetAt ?? positive(now + period, "resetAt");
      const limit = positive(rule.limit, "limit");
      const used = (current?.used ?? 0) + units;
      if (used > limit && (!rejected || resetAt - now > rejected.retryAfterMs!))
        rejected = new BudgetExceeded(rule.id, resetAt - now);
      pending.set(key, { rule: rule.id, used, limit, resetAt });
    }
    if (rejected) throw rejected;
    if (this.counters.size + added > this.maxKeys) {
      for (const [key, row] of this.counters)
        if (row.resetAt <= now && !pending.has(key)) this.counters.delete(key);
      if (this.counters.size + added > this.maxKeys) throw new BudgetExceeded("capacity");
    }
    for (const [key, row] of pending) this.counters.set(key, row);
    return Array.from(pending.values(), (row) => ({ ...row }));
  }
}
export function hierarchicalQuotas(
  id: string,
  period: QuotaRule["period"],
  limits: { organization: number; team: number; user: number },
): QuotaRule[] {
  const levels = ["organization", "team", "user"] as const;
  return levels.map((level, index) => ({
    id: `${identity(id)}.${level}`,
    period,
    limit: positive(limits[level], level),
    by: levels.slice(0, index + 1),
  }));
}
export function subscriptionQuotas(
  plans: Readonly<Record<string, readonly QuotaRule[]>>,
  plan: string,
): QuotaRule[] {
  if (!Object.hasOwn(plans, identity(plan)) || !plans[plan].length)
    throw new BudgetExceeded("unknown subscription");
  return plans[plan].map((rule) => ({ ...rule, by: [...rule.by] }));
}
