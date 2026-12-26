import { PolicyBook, composePolicy } from "./policies.js";
import type { PolicyDocument } from "./policies.js";
import { QuotaLedger } from "./quotas.js";
import type { QuotaSubject, QuotaCheck } from "./quotas.js";
import { BudgetExceeded } from "./window.js";

export interface PolicyDecision {
  sequence: number;
  version: number;
  at: number;
  source: "current" | "canary" | "override";
  outcome: "allowed" | "rejected" | "error";
  checks: QuotaCheck[];
}

export class PolicyRuntime {
  private readonly recent: PolicyDecision[] = [];
  private counts = { allowed: 0, rejected: 0, error: 0 };
  private sequence = 0;
  constructor(
    readonly book: PolicyBook,
    private readonly ledger = new QuotaLedger(),
    private readonly now: () => number = () => Date.now(),
  ) {}

  admit(subject: QuotaSubject, units = 1, controller?: PolicyDocument, method?: PolicyDocument) {
    const decision: PolicyDecision = {
      sequence: ++this.sequence,
      version: this.book.version,
      at: this.now(),
      source: "current",
      outcome: "error",
      checks: [],
    };
    try {
      const active = this.book.resolve(subject);
      decision.source = active.source;
      const effective =
        controller || method ? composePolicy(active.policy, controller, method) : active.policy;
      const rows = this.ledger.consume(subject, effective.rules, units, decision.checks);
      decision.outcome = "allowed";
      return rows;
    } catch (error) {
      if (error instanceof BudgetExceeded) decision.outcome = "rejected";
      throw error;
    } finally {
      this.counts[decision.outcome]++;
      this.recent.unshift(decision);
      if (this.recent.length > 25) this.recent.pop();
    }
  }

  get sequenceNumber() {
    return this.sequence;
  }
  snapshot() {
    return {
      sequence: this.sequence,
      counts: { ...this.counts },
      current: this.book.current,
      recent: structuredClone(this.recent),
    };
  }
}
