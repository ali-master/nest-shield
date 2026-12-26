import { BudgetExceeded, identity, positive } from "./window.js";

export interface QuotaSubject {
  organization?: string;
  team?: string;
  ip?: string;
  user?: string;
  tenant?: string;
  apiKey?: string;
  operation?: string;
}
export interface QuotaRule {
  id: string;
  by: readonly (keyof QuotaSubject)[];
  limit: number;
  rollover?: number;
  overage?: { mode: "deny" } | { mode: "allow"; maxUnits: number };
  period: number | "daily" | "weekly" | "monthly";
}
export interface QuotaUsage {
  rule: string;
  used: number;
  limit: number;
  resetAt: number;
  carried: number;
  overage: number;
  chargedOverage: number;
}
interface Counter extends QuotaUsage {
  expires: number;
  eligible: number;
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
  private readonly counters = new Map<string, Counter>();
  constructor(
    private readonly maxKeys = 10000,
    private readonly meter?: UsageMeter,
  ) {
    positive(maxKeys, "maxKeys");
  }

  consume(subject: QuotaSubject, rules: readonly QuotaRule[], units = 1): QuotaUsage[] {
    positive(units, "units");
    if (!rules.length || new Set(rules.map((rule) => rule.id)).size !== rules.length)
      throw new TypeError("Expected distinct quota rules");
    const now = Date.now();
    const pending = new Map<string, Counter>();
    let added = 0;
    let rejected: BudgetExceeded | undefined;
    for (const rule of rules) {
      const key = quotaKey(rule, subject);
      const previous = this.counters.get(key);
      if (!previous) added++;
      const current = previous && previous.resetAt > now ? previous : undefined;
      const cap = rule.rollover === undefined ? 0 : positive(rule.rollover, "rollover");
      const available = previous && previous.expires > now ? previous.eligible : 0;
      const carried = Math.min(cap, current?.carried ?? available);
      const resetAt =
        current?.resetAt ?? (carried && previous ? previous.expires : nextReset(now, rule.period));
      const base = positive(rule.limit, "limit");
      const limit = positive(base + carried, "effective limit");
      const used = (current?.used ?? 0) + units;
      const extra =
        rule.overage?.mode === "allow" ? positive(rule.overage.maxUnits, "maxUnits") : 0;
      const overage = Math.max(0, used - limit);
      const chargedOverage = Math.min(units, overage);
      if (
        used > positive(limit + extra, "hard limit") &&
        (!rejected || resetAt - now > rejected.retryAfterMs!)
      )
        rejected = new BudgetExceeded(rule.id, resetAt - now);
      const eligible = Math.max(0, Math.min(cap, base - used));
      const expires = eligible ? nextReset(resetAt, rule.period) : resetAt;
      pending.set(key, {
        rule: rule.id,
        used,
        limit,
        resetAt,
        carried,
        overage,
        chargedOverage,
        eligible,
        expires,
      });
    }
    if (rejected) throw rejected;
    if (this.counters.size + added > this.maxKeys) {
      for (const [key, row] of this.counters)
        if (row.expires <= now && !pending.has(key)) this.counters.delete(key);
      if (this.counters.size + added > this.maxKeys) throw new BudgetExceeded("capacity");
    }
    for (const [key, row] of pending) this.counters.set(key, row);
    const result = Array.from(
      pending.values(),
      ({ rule, used, limit, resetAt, carried, overage, chargedOverage }) => ({
        overage,
        chargedOverage,
        rule,
        used,
        limit,
        resetAt,
        carried,
      }),
    );
    this.meter?.record(now, subject, units, result);
    return result;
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
export interface UsageRecord {
  at: number;
  subject: QuotaSubject;
  units: number;
  quotas: QuotaUsage[];
}

export class UsageMeter {
  private readonly history = new Map<number, UsageRecord>();
  private sequence = 0;
  constructor(private readonly capacity = 1000) {
    positive(capacity, "capacity");
  }

  record(at: number, subject: QuotaSubject, units: number, quotas: QuotaUsage[]) {
    const { organization, team, tenant, user, apiKey, operation } = subject;
    this.history.set(++this.sequence, {
      at,
      subject: { organization, team, tenant, user, apiKey, operation },
      units,
      quotas: quotas.map((row) => ({ ...row })),
    });
    this.history.delete(this.sequence - this.capacity);
  }

  snapshot(
    filter: Pick<QuotaSubject, "tenant" | "organization" | "user" | "team" | "apiKey"> = {},
  ) {
    return Array.from(this.history.values())
      .filter((row) => Object.entries(filter).every(([key, value]) => row.subject[key] === value))
      .map((row) => structuredClone(row));
  }
}
export function spendCredits(
  ledger: QuotaLedger,
  subject: QuotaSubject,
  rules: readonly QuotaRule[],
  prices: Readonly<Record<string, number>>,
  operation: string,
  count = 1,
) {
  if (!Object.hasOwn(prices, identity(operation))) throw new BudgetExceeded("unknown operation");
  const cost = positive(prices[operation], "price") * positive(count, "count");
  return ledger
    .consume({ ...subject, operation }, rules, cost)
    .map((row) => ({ ...row, remaining: Math.max(0, row.limit - row.used) }));
}

function nextReset(now: number, period: QuotaRule["period"]) {
  if (typeof period === "number") return positive(now + positive(period, "period"), "resetAt");
  const date = new Date(now);
  date.setUTCHours(0, 0, 0, 0);
  switch (period) {
    case "daily":
      date.setUTCDate(date.getUTCDate() + 1);
      break;
    case "weekly":
      date.setUTCDate(date.getUTCDate() + 7 - ((date.getUTCDay() + 6) % 7));
      break;
    case "monthly":
      date.setUTCMonth(date.getUTCMonth() + 1, 1);
      break;
    default:
      throw new TypeError("Invalid calendar period");
  }
  return date.getTime();
}
