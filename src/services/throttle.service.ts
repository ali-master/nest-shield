import { Injectable, Inject, ServiceUnavailableException } from "@nestjs/common";
import { RateLimiterRes } from "rate-limiter-flexible";
import type { RateLimiterAbstract } from "rate-limiter-flexible";
import type {
  IStorageAdapter,
  IThrottleConfig,
  IProtectionResult,
  IProtectionContext,
  IShieldConfig,
  IMetricsCollector,
} from "../interfaces/index.js";
import { DI_TOKENS } from "../core/di-tokens.js";
import { ThrottleException } from "../core/exceptions.js";
import { HeaderGeneratorUtil } from "../common/utils/index.js";
import { createStorageRateLimiter } from "../storage/rate-limiter.factory.js";

/** Enforces fixed burst windows atomically, including across replicas sharing external storage. */
@Injectable()
export class ThrottleService {
  private readonly limiters = new Map<string, RateLimiterAbstract>();
  constructor(
    @Inject(DI_TOKENS.SHIELD_MODULE_OPTIONS) private readonly options: IShieldConfig,
    @Inject(DI_TOKENS.SHIELD_STORAGE) private readonly storage: IStorageAdapter,
    @Inject(DI_TOKENS.METRICS_SERVICE) private readonly metricsService: IMetricsCollector,
  ) {}

  /** Consumes one burst allowance; backend failures cannot silently bypass protection. */
  async consume(
    context: IProtectionContext,
    config?: Partial<IThrottleConfig>,
  ): Promise<IProtectionResult> {
    const merged = { ...this.options.throttle, ...config } as IThrottleConfig;
    if (
      !merged.enabled ||
      merged.ignoreUserAgents?.some((regex) => {
        regex.lastIndex = 0;
        return regex.test(context.userAgent);
      })
    )
      return { allowed: true };
    const limiter = this.getLimiter(merged);
    try {
      const result = await limiter.consume(this.generateKey(context, merged));
      const reset = Date.now() + result.msBeforeNext;
      this.metricsService.increment("throttle_consumed", 1, {
        path: context.path,
        method: context.method,
      });
      return {
        allowed: true,
        metadata: {
          limit: merged.limit,
          remaining: result.remainingPoints,
          reset,
          headers: this.generateHeaders(merged, result.remainingPoints, reset),
        },
      };
    } catch (error) {
      if (error instanceof RateLimiterRes) {
        const reset = Date.now() + error.msBeforeNext;
        this.metricsService.increment("throttle_exceeded", 1, {
          path: context.path,
          method: context.method,
        });
        const message =
          typeof merged.customResponseMessage === "function"
            ? merged.customResponseMessage(context)
            : merged.customResponseMessage || "Too many requests";
        throw new ThrottleException(message, Math.max(1, Math.ceil(error.msBeforeNext / 1000)), {
          limit: merged.limit,
          ttl: merged.ttl,
          remaining: 0,
          reset,
          headers: this.generateHeaders(merged, 0, reset),
        });
      }
      this.metricsService.increment("throttle_error", 1, {
        path: context.path,
        method: context.method,
      });
      throw new ServiceUnavailableException("Throttle storage unavailable");
    }
  }

  /** Clears only the caller's counter for the selected burst policy. */
  async reset(context: IProtectionContext, config?: Partial<IThrottleConfig>): Promise<void> {
    const merged = { ...this.options.throttle, ...config } as IThrottleConfig;
    await this.getLimiter(merged).delete(this.generateKey(context, merged));
  }

  /** Reads the same atomic counter used for admission, including its remaining window. */
  async getStatus(
    context: IProtectionContext,
    config?: Partial<IThrottleConfig>,
  ): Promise<{ count: number; remaining: number; reset: number }> {
    const merged = { ...this.options.throttle, ...config } as IThrottleConfig;
    const result = merged.enabled
      ? await this.getLimiter(merged).get(this.generateKey(context, merged))
      : null;
    return {
      count: result?.consumedPoints || 0,
      remaining: result?.remainingPoints ?? merged.limit,
      reset: result ? Date.now() + result.msBeforeNext : 0,
    };
  }

  /** Reuses policy state while keeping different limits and window lengths isolated. */
  private getLimiter(config: IThrottleConfig): RateLimiterAbstract {
    if (
      !Number.isInteger(config.limit) ||
      config.limit < 0 ||
      !Number.isFinite(config.ttl) ||
      config.ttl <= 0
    ) {
      throw new Error("Throttle limit must be a non-negative integer and ttl must be positive");
    }
    const signature = `${config.limit}:${config.ttl}`;
    let limiter = this.limiters.get(signature);
    if (!limiter) {
      limiter = createStorageRateLimiter(this.options.storage, this.storage, {
        points: config.limit,
        duration: config.ttl,
        keyPrefix: `throttle:${signature}`,
      });
      this.limiters.set(signature, limiter);
    }
    return limiter;
  }

  /** Uses authenticated identity and route templates unless the application supplies a key. */
  private generateKey(context: IProtectionContext, config: IThrottleConfig): string {
    return config.keyGenerator
      ? config.keyGenerator(context)
      : `${context.method}:${context.path}:${context.userId || context.ip || "global"}`;
  }

  /** Publishes remaining allowance and retry timing using the existing header contract. */
  private generateHeaders(
    config: IThrottleConfig,
    remaining: number,
    reset: number,
  ): Record<string, string> {
    return {
      ...HeaderGeneratorUtil.generateRateLimitHeaders({
        limit: config.limit,
        remaining,
        reset: new Date(reset),
      }),
      ...(remaining === 0
        ? { "Retry-After": String(Math.max(1, Math.ceil((reset - Date.now()) / 1000))) }
        : {}),
      ...config.customHeaders,
    };
  }

  /** Backend TTLs expire counters automatically; retained for existing cleanup callers. */
  async cleanup(): Promise<void> {}
}
