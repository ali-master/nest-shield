import type { CanActivate, ExecutionContext } from "@nestjs/common";
import type { QuotaLedger, QuotaSubject, QuotaRule } from "../engine/quotas.js";
import { ShieldException } from "../core/exceptions.js";
import { BudgetExceeded } from "../engine/window.js";

import type { PolicyRuntime } from "../engine/runtime.js";
import { SetMetadata } from "@nestjs/common";
import { composePolicy, validatePolicy } from "../engine/policies.js";
import type { PolicyDocument } from "../engine/policies.js";

const key = Symbol("quota.policy");
export function QuotaPolicy(policy: PolicyDocument) {
  return SetMetadata(key, validatePolicy(policy));
}

export class PolicyGuard implements CanActivate {
  constructor(
    private readonly runtime: PolicyRuntime,
    private readonly resolve: (ctx: ExecutionContext) => { subject: QuotaSubject; units?: number },
  ) {}
  canActivate(ctx: ExecutionContext) {
    try {
      const { subject, units } = this.resolve(ctx);
      this.runtime.admit(
        subject,
        units,
        Reflect.getMetadata(key, ctx.getClass()),
        Reflect.getMetadata(key, ctx.getHandler()),
      );
      return true;
    } catch (error) {
      throw quotaError(error);
    }
  }
}

function quotaError(error: unknown) {
  if (!(error instanceof BudgetExceeded)) return error;
  return new ShieldException(
    "Quota exhausted",
    429,
    error.retryAfterMs ? Math.ceil(error.retryAfterMs / 1000) : undefined,
  );
}
export class QuotaGuard implements CanActivate {
  constructor(
    private readonly ledger:
      | Pick<QuotaLedger, "consume">
      | import("../engine/shared-quota.js").DistributedQuotaLedger,
    private readonly resolve: (ctx: ExecutionContext) => {
      subject: QuotaSubject;
      rules: readonly QuotaRule[];
      units?: number;
    },
  ) {}
  canActivate(ctx: ExecutionContext) {
    try {
      const { subject, rules, units } = this.resolve(ctx);
      const controller: PolicyDocument | undefined = Reflect.getMetadata(key, ctx.getClass());
      const method: PolicyDocument | undefined = Reflect.getMetadata(key, ctx.getHandler());
      const effective =
        controller || method ? composePolicy({ rules }, controller, method).rules : rules;
      const result = this.ledger.consume(subject, effective, units);
      if (result instanceof Promise)
        return result.then(
          () => true,
          (error: unknown) => {
            throw quotaError(error);
          },
        );
    } catch (error) {
      throw quotaError(error);
    }
    return true;
  }
}
