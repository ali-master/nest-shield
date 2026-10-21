import type { NestInterceptor, ExecutionContext, CallHandler } from "@nestjs/common";
import { SSE_METADATA } from "@nestjs/common/constants.js";
import { Injectable } from "@nestjs/common";
import { Observable, defer, lastValueFrom } from "rxjs";
import { tap } from "rxjs/operators";
import type { Reflector } from "@nestjs/core";
import { SHIELD_DECORATORS } from "../core/constants.js";
import {
  InjectShieldConfig,
  InjectReflector,
  InjectCircuitBreaker,
} from "../core/injection.decorators.js";
import type {
  IShieldConfig,
  ICircuitBreakerConfig,
} from "../interfaces/shield-config.interface.js";
import type { CircuitBreakerService } from "../services/index.js";

@Injectable()
export class CircuitBreakerInterceptor implements NestInterceptor {
  constructor(
    @InjectShieldConfig() private readonly options: IShieldConfig,
    @InjectReflector() private readonly reflector: Reflector,
    @InjectCircuitBreaker() private readonly circuitBreakerService: CircuitBreakerService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== "http" || !this.options.global?.enabled) return next.handle();
    const request = context.switchToHttp().getRequest();
    if (request.shieldBypassed || this.reflector.get<boolean>(SSE_METADATA, context.getHandler()))
      return next.handle();
    const config = this.getConfig(context);

    if (!config?.enabled) {
      return next.handle();
    }

    const handler = context.getHandler();
    const classRef = context.getClass();
    const key = `${classRef.name}.${handler.name}`;
    const protectionContext = request.shieldContext;

    return defer(() =>
      this.circuitBreakerService.execute(
        key,
        () => lastValueFrom(next.handle(), { defaultValue: undefined }),
        protectionContext,
        config,
      ),
    ).pipe(
      tap({
        finalize: () => {
          request.circuitBreakerInfo = {
            state: this.circuitBreakerService.getState(key),
            stats: this.circuitBreakerService.getStats(key),
          };
        },
      }),
    );
  }

  private getConfig(context: ExecutionContext): ICircuitBreakerConfig | undefined {
    const handler = context.getHandler();
    const classRef = context.getClass();

    const handlerConfig = this.reflector.get<Partial<ICircuitBreakerConfig>>(
      SHIELD_DECORATORS.CIRCUIT_BREAKER,
      handler,
    );
    const classConfig = this.reflector.get<Partial<ICircuitBreakerConfig>>(
      SHIELD_DECORATORS.CIRCUIT_BREAKER,
      classRef,
    );
    const globalConfig = this.options.circuitBreaker;

    const merged: any = { ...globalConfig, ...classConfig, ...handlerConfig };
    // Ensure enabled is always a boolean
    if (merged.enabled === undefined) {
      merged.enabled = false;
    }
    return merged as ICircuitBreakerConfig;
  }
}
