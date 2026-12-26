import { Injectable, Inject, ServiceUnavailableException } from "@nestjs/common";
import { RateLimiterRes } from "rate-limiter-flexible";
import type { RateLimiterAbstract } from "rate-limiter-flexible";
import type {
  IStorageAdapter,
  IRateLimitConfig,
  IProtectionResult,
  IProtectionContext,
} from "../interfaces/shield-config.interface.js";
import { DI_TOKENS } from "../core/di-tokens.js";
import { RateLimitException } from "../core/exceptions.js";
import type { IMetricsCollector } from "../interfaces/index.js";
import { HeaderGeneratorUtil } from "../common/utils/index.js";

import { createStorageRateLimiter } from "../storage/rate-limiter.factory.js";

/**
 * Rate limiting backed by the `rate-limiter-flexible` package.
 *
 * The service keeps the existing NestShield contract (`consume`, route-isolated
 * keys, custom key generators, headers and `RateLimitException`) but delegates
 * the actual counting/window/block bookkeeping to `rate-limiter-flexible`.
 *
 * All configured external stores use atomic counters in their application namespace.
 */
@Injectable()
export class RateLimitService {
  private readonly globalConfig: IRateLimitConfig;

  /** One limiter instance per unique `points:duration:blockDuration` config. */
  private readonly limiters = new Map<string, RateLimiterAbstract>();

  /** Dedicated limiter used by the manual block/isBlocked helpers. */
  private blockLimiter?: RateLimiterAbstract;

  constructor(
    @Inject(DI_TOKENS.SHIELD_MODULE_OPTIONS) private readonly options: any,
    @Inject(DI_TOKENS.SHIELD_STORAGE) private readonly storage: IStorageAdapter,
    @Inject(DI_TOKENS.METRICS_SERVICE) private readonly metricsService: IMetricsCollector,
  ) {
    this.globalConfig = this.options.rateLimit || {};
  }

  async consume(
    context: IProtectionContext,
    config?: Partial<IRateLimitConfig>,
  ): Promise<IProtectionResult> {
    const mergedConfig = { ...this.globalConfig, ...config };

    if (!mergedConfig.enabled) {
      return { allowed: true };
    }

    const key = this.generateKey(context, mergedConfig);
    const limiter = this.getLimiter(mergedConfig);

    try {
      if (await this.isBlocked(context)) {
        const blocked = await this.getBlockLimiter().get(context.ip);
        throw new RateLimitException(
          "IP address is blocked",
          Math.max(1, Math.ceil((blocked?.msBeforeNext || 1000) / 1000)),
        );
      }
      let cost: number;
      try {
        const { cost: configured = 1 } = mergedConfig;
        cost = typeof configured === "function" ? configured(context) : configured;
        if (!Number.isSafeInteger(cost) || cost <= 0) throw new RangeError();
      } catch {
        this.metricsService.increment("rate_limit_invalid_cost", 1, {
          path: context.path,
          method: context.method,
        });
        throw new ServiceUnavailableException("Invalid rate limit cost");
      }
      const res = await limiter.consume(key, cost);
      const remaining = Math.max(0, res.remainingPoints);
      const reset = Date.now() + res.msBeforeNext;
      const response = context.response?.raw || context.response;
      if (
        (mergedConfig.skipSuccessfulRequests || mergedConfig.skipFailedRequests) &&
        response?.once
      ) {
        response.once("finish", () => {
          const successful = response.statusCode < 400;
          if (
            Date.now() < reset &&
            ((successful && mergedConfig.skipSuccessfulRequests) ||
              (!successful && mergedConfig.skipFailedRequests))
          ) {
            void limiter
              .reward(key, cost)
              .catch(() => this.metricsService.increment("rate_limit_refund_error"));
          }
        });
      }

      this.metricsService.increment("rate_limit_consumed", 1, {
        path: context.path,
        method: context.method,
      });

      return {
        allowed: true,
        metadata: {
          limit: mergedConfig.points,
          remaining,
          reset,
          headers: this.generateHeaders(mergedConfig, remaining, reset),
        },
      };
    } catch (error) {
      if (error instanceof RateLimitException || error instanceof ServiceUnavailableException)
        throw error;
      // `rate-limiter-flexible` rejects with a RateLimiterRes when the limit is
      // exhausted (or the key is blocked); any other rejection is a backend error.
      if (error instanceof RateLimiterRes) {
        const reset = Date.now() + error.msBeforeNext;
        const retryAfter = Math.ceil(error.msBeforeNext / 1000);

        this.metricsService.increment("rate_limit_exceeded", 1, {
          path: context.path,
          method: context.method,
        });

        const message =
          typeof mergedConfig.customResponseMessage === "function"
            ? mergedConfig.customResponseMessage(context)
            : mergedConfig.customResponseMessage || "Rate limit exceeded";

        throw new RateLimitException(message, retryAfter, {
          limit: mergedConfig.points,
          remaining: 0,
          reset,
        });
      }

      // A failed quota lookup cannot authorize unmetered traffic.
      this.metricsService.increment("rate_limit_error", 1, {
        path: context.path,
        method: context.method,
      });

      throw new ServiceUnavailableException("Rate limit storage unavailable");
    }
  }

  async reset(context: IProtectionContext, config?: Partial<IRateLimitConfig>): Promise<void> {
    const mergedConfig = { ...this.globalConfig, ...config };
    const key = this.generateKey(context, mergedConfig);
    await this.getLimiter(mergedConfig).delete(key);
  }

  async getRemaining(
    context: IProtectionContext,
    config?: Partial<IRateLimitConfig>,
  ): Promise<number> {
    const mergedConfig = { ...this.globalConfig, ...config };

    if (!mergedConfig.enabled) {
      return mergedConfig.points;
    }

    const key = this.generateKey(context, mergedConfig);
    const res = await this.getLimiter(mergedConfig).get(key);
    return res ? Math.max(0, res.remainingPoints) : mergedConfig.points;
  }

  async block(context: IProtectionContext, duration: number, _reason?: string): Promise<void> {
    await this.getBlockLimiter().block(context.ip, duration);
  }

  async isBlocked(context: IProtectionContext): Promise<boolean> {
    const res = await this.getBlockLimiter().get(context.ip);
    return !!res && res.msBeforeNext > 0;
  }

  /**
   * Returns (creating if needed) a limiter for the given config. Limiters are
   * cached per `points:duration:blockDuration` signature and isolate keys via a
   * distinct keyPrefix so different limits never share counters.
   */
  private getLimiter(config: IRateLimitConfig): RateLimiterAbstract {
    if (
      !Number.isInteger(config.points) ||
      config.points < 0 ||
      !Number.isFinite(config.duration) ||
      config.duration <= 0 ||
      (config.blockDuration !== undefined &&
        (!Number.isFinite(config.blockDuration) || config.blockDuration < 0))
    ) {
      throw new Error("Rate limit points must be non-negative and duration must be positive");
    }
    const blockDuration = config.blockDuration ?? 0;
    const signature = `${config.points}:${config.duration}:${blockDuration}`;

    let limiter = this.limiters.get(signature);
    if (!limiter) {
      limiter = this.createLimiter({
        points: config.points,
        duration: config.duration,
        blockDuration,
        keyPrefix: `nest-shield:rl:${signature}`,
      });
      this.limiters.set(signature, limiter);
    }
    return limiter;
  }

  private getBlockLimiter(): RateLimiterAbstract {
    if (!this.blockLimiter) {
      this.blockLimiter = this.createLimiter({
        points: 1,
        duration: 1,
        keyPrefix: "nest-shield:block",
      });
    }
    return this.blockLimiter;
  }

  private createLimiter(opts: {
    points: number;
    duration: number;
    keyPrefix: string;
    blockDuration?: number;
  }): RateLimiterAbstract {
    return createStorageRateLimiter(this.options.storage, this.storage, opts);
  }

  private generateKey(context: IProtectionContext, config: IRateLimitConfig): string {
    if (config.keyGenerator) return config.keyGenerator(context);

    // Default: isolate the limit per route so each endpoint's configured
    // `points` apply independently instead of sharing one per-identity counter.
    const identity = context.userId || context.ip || "global";
    return `${context.method}:${context.path}:${identity}`;
  }

  private generateHeaders(
    config: IRateLimitConfig,
    remaining: number,
    resetTime: number,
  ): Record<string, string> {
    const headers = HeaderGeneratorUtil.generateRateLimitHeaders({
      limit: config.points,
      remaining,
      reset: new Date(resetTime),
      prefix: "X-RateLimit",
    });

    if (config.customHeaders) {
      Object.assign(headers, config.customHeaders);
    }

    return headers;
  }

  /**
   * No-op retained for API compatibility. `rate-limiter-flexible` manages key
   * expiry internally (TTLs for redis, timers for memory), so there is nothing
   * to sweep here.
   */
  async cleanup(): Promise<void> {}
}
