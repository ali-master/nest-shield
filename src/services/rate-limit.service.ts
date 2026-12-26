import { Injectable, Inject, ServiceUnavailableException } from "@nestjs/common";
import { RateLimiterRes } from "rate-limiter-flexible";
import type { RateLimiterAbstract } from "rate-limiter-flexible";
import type {
  IStorageAdapter,
  IRateLimitConfig,
  IRateLimitDecision,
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

  /** One limiter instance per mode and quota signature. */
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

    const { mode = "enforce", policy, points: limit, onDecision } = mergedConfig;
    const shadow = mode === "shadow";
    const limiter = this.getLimiter(mergedConfig);
    const labels = { path: context.path, method: context.method };
    const report = (outcome: Omit<IRateLimitDecision, "mode" | "policy" | "limit">) => {
      const decision = { mode, policy, limit, ...outcome };
      if (onDecision) {
        const failed = () => this.metricsService.increment("rate_limit_observer_error");
        try {
          void Promise.resolve(onDecision({ ...decision })).catch(failed);
        } catch {
          failed();
        }
      }
      return decision;
    };

    // Manual blocks apply independently of the quota being evaluated.
    let blocked;
    try {
      blocked = await this.getBlockLimiter().get(context.ip);
    } catch {
      report({ allowed: false, wouldBlock: null, reason: "STORAGE_ERROR" });
      this.metricsService.increment("rate_limit_error", 1, labels);
      throw new ServiceUnavailableException("Rate limit storage unavailable");
    }
    if (blocked && blocked.msBeforeNext > 0) {
      const retryAfter = Math.max(1, Math.ceil(blocked.msBeforeNext / 1000));
      report({ allowed: false, wouldBlock: true, reason: "IP_BLOCKED", retryAfter });
      throw new RateLimitException("IP address is blocked", retryAfter);
    }

    let cost: number;
    try {
      const { cost: configured = 1 } = mergedConfig;
      cost = typeof configured === "function" ? configured(context) : configured;
      if (!Number.isSafeInteger(cost) || cost <= 0) throw new RangeError();
    } catch {
      report({ allowed: shadow, wouldBlock: null, reason: "INVALID_COST" });
      this.metricsService.increment("rate_limit_invalid_cost", 1, labels);
      if (shadow) return { allowed: true };
      throw new ServiceUnavailableException("Invalid rate limit cost");
    }

    const key = this.generateKey(context, mergedConfig);
    if (context.metadata) context.metadata.rateLimitKey = key;
    let wouldBlock = false;
    let res: RateLimiterRes;
    try {
      res = await limiter.consume(key, cost);
    } catch (error) {
      if (!(error instanceof RateLimiterRes)) {
        report({ allowed: shadow, wouldBlock: null, reason: "STORAGE_ERROR", cost });
        this.metricsService.increment(
          shadow ? "rate_limit_shadow_error" : "rate_limit_error",
          1,
          labels,
        );
        if (shadow) return { allowed: true };
        throw new ServiceUnavailableException("Rate limit storage unavailable");
      }
      wouldBlock = true;
      res = error;
    }

    const remaining = Math.max(0, res.remainingPoints);
    const reset = Date.now() + res.msBeforeNext;
    const retryAfter = Math.ceil(res.msBeforeNext / 1000);
    const decision = report({
      allowed: shadow || !wouldBlock,
      wouldBlock,
      reason: wouldBlock ? "RATE_LIMIT_EXCEEDED" : "WITHIN_LIMIT",
      cost,
      consumed: res.consumedPoints,
      remaining,
      reset,
      ...(wouldBlock && { retryAfter }),
    });
    if (wouldBlock) {
      this.metricsService.increment(
        shadow ? "rate_limit_shadow_would_block" : "rate_limit_exceeded",
        1,
        labels,
      );
      if (!shadow) {
        const message =
          typeof mergedConfig.customResponseMessage === "function"
            ? mergedConfig.customResponseMessage(context)
            : mergedConfig.customResponseMessage || "Rate limit exceeded";
        throw new RateLimitException(message, retryAfter, { limit, remaining: 0, reset });
      }
    } else {
      this.metricsService.increment(
        shadow ? "rate_limit_shadow_consumed" : "rate_limit_consumed",
        1,
        labels,
      );
      if (!shadow) this.metricsService.increment("rate_limit_points_charged", cost, labels);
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
    }

    return {
      allowed: true,
      metadata: {
        limit,
        remaining,
        reset,
        decision,
        ...(!shadow && { headers: this.generateHeaders(mergedConfig, remaining, reset) }),
      },
    };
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
   * cached per mode and quota signature and isolate keys via a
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
    if (config.mode !== undefined && config.mode !== "enforce" && config.mode !== "shadow") {
      throw new Error("Rate limit mode must be enforce or shadow");
    }
    const prefix = config.mode === "shadow" ? "shadow:" : "";
    const signature = `${prefix}${config.points}:${config.duration}:${blockDuration}`;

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
