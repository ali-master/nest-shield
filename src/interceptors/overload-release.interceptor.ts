import type { NestInterceptor, ExecutionContext, CallHandler } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import type { Observable } from "rxjs";
import { finalize } from "rxjs/operators";
import { InjectOverload } from "../core/injection.decorators.js";
import type { OverloadService } from "../services/index.js";

@Injectable()
export class OverloadReleaseInterceptor implements NestInterceptor {
  constructor(@InjectOverload() private readonly overloadService: OverloadService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== "http") return next.handle();
    const request = context.switchToHttp().getRequest();
    if (request.shieldReleaseOverload) {
      return next.handle().pipe(finalize(request.shieldReleaseOverload));
    }
    if (!request.overloadInfo) return next.handle();
    return next.handle().pipe(finalize(() => this.overloadService.release()));
  }
}
