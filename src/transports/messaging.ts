import type { CallHandler, ExecutionContext, NestInterceptor } from "@nestjs/common";
import { defer, finalize } from "rxjs";
import type { ConcurrencyLimit } from "../engine/concurrency.js";
import { identity, BudgetExceeded, WindowBudget } from "../engine/window.js";
import type { WindowLimit } from "../engine/window.js";
export class MessageProtection implements NestInterceptor {
  private readonly budget: WindowBudget;
  constructor(
    private readonly pool: ConcurrencyLimit,
    calls: WindowLimit,
    private readonly RpcError: new (error: object) => Error,
  ) {
    this.budget = new WindowBudget(calls, "messages");
  }
  intercept(context: ExecutionContext, next: CallHandler) {
    if (context.getType() !== "rpc") return next.handle();
    return defer(() => {
      const rpc = context.switchToRpc().getContext();
      const key = rpc?.getTopic?.() ?? rpc?.getSubject?.() ?? rpc?.getPattern?.();
      if (typeof key !== "string" || !key.trim() || key.length > 1024)
        throw new this.RpcError({ code: "INVALID_ARGUMENT" });
      let release: (() => void) | undefined;
      try {
        release = this.pool.acquire(identity(key));
        this.budget.consume(key);
      } catch (error) {
        release?.();
        if (error instanceof BudgetExceeded)
          throw new this.RpcError({ code: "RESOURCE_EXHAUSTED" });
        throw error;
      }
      return defer(() => next.handle()).pipe(finalize(release));
    });
  }
}
