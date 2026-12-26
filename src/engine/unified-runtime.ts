import type { PolicyBook } from "./policies.js";
import type { QuotaLedger, QuotaSubject } from "./quotas.js";
import type { DistributedQuotaLedger } from "./shared-quota.js";
export class UnifiedRuntime {
  constructor(
    readonly book:
      | Pick<PolicyBook, "resolve">
      | import("./last-good.js").LastGoodPolicy
      | ReturnType<typeof import("./compiled-policy.js").compileProtection>
      | import("./async-resolution.js").AsyncPolicies,
    readonly ledger: Pick<QuotaLedger, "consume"> | Pick<DistributedQuotaLedger, "consume">,
  ) {}
  async admit(subject: QuotaSubject, units = 1) {
    const owner = { ...subject };
    const active = await this.book.resolve(owner);
    return {
      source: active.source,
      usage: await this.ledger.consume(owner, active.policy.rules, units),
    };
  }
}
