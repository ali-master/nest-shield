import { QuotaLedger, quotaKey } from "./quotas.js";
import type { QuotaSubject, QuotaRule } from "./quotas.js";
import type { RedisState } from "../distributed/state.js";
import { validatePolicy } from "./policies.js";

class Transaction extends QuotaLedger {
  apply(
    keys: string[],
    rows: unknown[],
    subject: QuotaSubject,
    rules: readonly QuotaRule[],
    units: number,
  ) {
    keys.forEach((key, i) => {
      if (rows[i] !== undefined)
        this.counters.set(key, rows[i] as Parameters<typeof this.counters.set>[1]);
    });
    const result = this.consume(subject, rules, units);
    return {
      result,
      writes: keys.map((k) => {
        const value = this.counters.get(k)!;
        return { value, until: value.expires };
      }),
    };
  }
}
export class DistributedQuotaLedger {
  constructor(private readonly state: Pick<RedisState, "update">) {}
  async consume(subject: QuotaSubject, rules: readonly QuotaRule[], units = 1) {
    const policy = validatePolicy({ rules });
    const owner = { ...subject };
    const keys = policy.rules.map((rule) => quotaKey(rule, owner));
    return this.state.update("quota", keys, (rows, now) =>
      new Transaction(256, undefined, () => now).apply(keys, rows, owner, policy.rules, units),
    );
  }
}
