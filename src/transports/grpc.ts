import type { CallHandler, ExecutionContext, NestInterceptor } from "@nestjs/common";
import { isObservable, tap } from "rxjs";
import { WindowBudget, identity } from "../engine/window.js";
import type { WindowLimit } from "../engine/window.js";

export interface GrpcLimits {
  calls: WindowLimit;
  incoming?: WindowLimit;
  outgoing?: WindowLimit;
  identify: (context: ExecutionContext) => string;
}

export class GrpcProtection implements NestInterceptor {
  private readonly calls: WindowBudget;
  private readonly incoming?: WindowBudget;
  private readonly outgoing?: WindowBudget;
  constructor(
    private readonly options: GrpcLimits,
    private readonly RpcError: new (error: object) => Error,
  ) {
    this.calls = new WindowBudget(options.calls, "calls");
    if (options.incoming) this.incoming = new WindowBudget(options.incoming, "incoming");
    if (options.outgoing) this.outgoing = new WindowBudget(options.outgoing, "outgoing");
  }

  intercept(context: ExecutionContext, next: CallHandler) {
    if (context.getType() !== "rpc") return next.handle();
    let user: string;
    try {
      user = identity(this.options.identify(context));
    } catch {
      throw new this.RpcError({ code: 16, details: "Unauthenticated" });
    }
    const key = JSON.stringify([user, context.getClass().name, context.getHandler().name]);
    const charge = (budget: WindowBudget) => {
      try {
        budget.consume(key);
      } catch {
        throw new this.RpcError({ code: 8, details: "Quota exhausted" });
      }
    };
    charge(this.calls);
    const args = context.getArgs();
    const incoming = this.incoming;
    if (incoming) {
      if (isObservable(args[0])) args[0] = args[0].pipe(tap(() => charge(incoming)));
      else charge(incoming);
    }
    const outgoing = this.outgoing;
    return outgoing ? next.handle().pipe(tap(() => charge(outgoing))) : next.handle();
  }
}
