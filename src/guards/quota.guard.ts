import type { CanActivate, ExecutionContext } from "@nestjs/common";
import type { QuotaLedger, QuotaSubject, QuotaRule } from "../engine/quotas.js";
import { ShieldException } from "../core/exceptions.js";
import { BudgetExceeded } from "../engine/window.js";

export class QuotaGuard implements CanActivate {
  constructor(
    private readonly ledger: QuotaLedger,
    private readonly resolve: (ctx: ExecutionContext) => {
      subject: QuotaSubject;
      rules: readonly QuotaRule[];
      units?: number;
    },
  ) {}
  canActivate(ctx: ExecutionContext) {
    const { subject, rules, units } = this.resolve(ctx);
    try {
      this.ledger.consume(subject, rules, units);
    } catch (error) {
      if (error instanceof BudgetExceeded)
        throw new ShieldException(
          "Quota exhausted",
          429,
          error.retryAfterMs ? Math.ceil(error.retryAfterMs / 1000) : undefined,
        );
      throw error;
    }
    return true;
  }
}
