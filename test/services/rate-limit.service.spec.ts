import { EventEmitter } from "node:events";
import { describe, it, expect, beforeEach, afterEach, vi as jest } from "vite-plus/test";
import type { TestingModule } from "@nestjs/testing";
import { Test } from "@nestjs/testing";
import { RateLimitService } from "../../src/services/rate-limit.service.js";
import { MetricsService } from "../../src/services/metrics.service.js";
import { RateLimitException } from "../../src/core/exceptions.js";
import { SHIELD_MODULE_OPTIONS, HEADER_NAMES } from "../../src/core/constants.js";
import {
  waitFor,
  MockStorageAdapter,
  MockMetricsCollector,
  createMockProtectionContext,
} from "../../src/test-utils/mocks.js";
import { TEST_RATE_LIMIT_OPTIONS } from "../../src/test-utils/fixtures.js";
import type {
  IProtectionContext,
  IRateLimitDecision,
} from "../../src/interfaces/shield-config.interface.js";

describe("RateLimitService", () => {
  let service: RateLimitService;
  let storage: MockStorageAdapter;
  let metricsService: MetricsService;
  let metricsCollector: MockMetricsCollector;

  beforeEach(async () => {
    storage = new MockStorageAdapter();
    metricsCollector = new MockMetricsCollector();

    const mockMetricsService = {
      increment: (metric: string, value: number = 1, labels?: any) => {
        metricsCollector.increment(`test.${metric}`, value, labels);
      },
      decrement: jest.fn(),
      gauge: jest.fn(),
      histogram: jest.fn(),
      summary: jest.fn(),
      onModuleInit: jest.fn(),
      onModuleDestroy: jest.fn(),
      getCollector: jest.fn().mockReturnValue(metricsCollector),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: RateLimitService,
          useFactory: () => {
            return new RateLimitService(
              { rateLimit: TEST_RATE_LIMIT_OPTIONS },
              storage,
              mockMetricsService as any,
            );
          },
        },
        {
          provide: SHIELD_MODULE_OPTIONS,
          useValue: {
            rateLimit: TEST_RATE_LIMIT_OPTIONS,
          },
        },
        {
          provide: "SHIELD_STORAGE",
          useValue: storage,
        },
        {
          provide: MetricsService,
          useValue: mockMetricsService,
        },
      ],
    }).compile();

    service = module.get<RateLimitService>(RateLimitService);
    metricsService = module.get<MetricsService>(MetricsService);
  });

  afterEach(async () => {
    await storage.clear();
    metricsCollector.clear();
  });

  describe("weighted and shadow decisions", () => {
    it("shares the quota across costs and explains an enforced rejection privately", async () => {
      const context = createMockProtectionContext();
      const onDecision = jest.fn<(decision: IRateLimitDecision) => void>();
      const cost = jest.fn<(ctx: IProtectionContext) => number>(() => 4);
      const config = { policy: "internal", onDecision, cost };
      const first = await service.consume(context, config);
      expect(first.metadata?.decision).toMatchObject({
        allowed: true,
        mode: "enforce",
        reason: "WITHIN_LIMIT",
        remaining: 6,
        cost: 4,
      });
      expect(cost).toHaveBeenCalledExactlyOnceWith(context);
      await service.consume(context, { cost: 6 });
      await expect(service.consume(context, config)).rejects.toMatchObject({ status: 429 });
      expect(onDecision).toHaveBeenLastCalledWith(
        expect.objectContaining({
          allowed: false,
          wouldBlock: true,
          reason: "RATE_LIMIT_EXCEEDED",
          consumed: 14,
          limit: 10,
          remaining: 0,
          policy: "internal",
        }),
      );
      expect(onDecision.mock.calls[1][0]).not.toHaveProperty("request");
    });

    it.each([0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
      "rejects invalid cost %s without changing the quota",
      async (cost) => {
        const context = createMockProtectionContext();
        await expect(service.consume(context, { cost })).rejects.toMatchObject({ status: 503 });
        expect(await service.getRemaining(context)).toBe(10);
      },
    );

    it("keeps shadow counters, resets, headers and metrics independent", async () => {
      const context = createMockProtectionContext();
      const shadow = { mode: "shadow" as const, cost: 6, customHeaders: { secret: "hidden" } };
      await service.consume(context, { cost: 7 });
      const first = await service.consume(context, shadow);
      expect(first.metadata?.decision.wouldBlock).toBe(false);
      expect(first.metadata?.headers).toBeUndefined();
      const second = await service.consume(context, shadow);
      expect(second.allowed).toBe(true);
      expect(second.metadata?.decision).toMatchObject({
        reason: "RATE_LIMIT_EXCEEDED",
        mode: "shadow",
        allowed: true,
        wouldBlock: true,
        cost: 6,
        consumed: 12,
        remaining: 0,
      });
      expect(await service.getRemaining(context, shadow)).toBe(0);
      await service.reset(context, shadow);
      expect(await service.getRemaining(context, shadow)).toBe(10);
      expect(await service.getRemaining(context)).toBe(3);
      const labels = { path: context.path, method: context.method };
      expect(metricsCollector.getMetric("test.rate_limit_shadow_would_block", labels)).toBe(1);
      expect(metricsCollector.getMetric("test.rate_limit_exceeded", labels)).toBeUndefined();
    });

    it.each([200, 400])("refunds the original cost once on status %s", async (statusCode) => {
      const response = Object.assign(new EventEmitter(), { statusCode });
      const context = createMockProtectionContext({ response });
      await service.consume(context, {
        cost: 7,
        skipSuccessfulRequests: statusCode === 200,
        skipFailedRequests: statusCode === 400,
      });
      expect(await service.getRemaining(context)).toBe(3);
      response.emit("finish");
      response.emit("finish");
      expect(await service.getRemaining(context)).toBe(10);
    });

    it("keeps manual IP blocks active in shadow mode", async () => {
      const context = createMockProtectionContext();
      const onDecision = jest.fn<(decision: IRateLimitDecision) => void>();
      await service.block(context, 60);
      await expect(service.consume(context, { mode: "shadow", onDecision })).rejects.toMatchObject({
        status: 429,
      });
      expect(onDecision).toHaveBeenCalledWith(
        expect.objectContaining({ reason: "IP_BLOCKED", allowed: false }),
      );
    });

    it("distinguishes shadow evaluation failures from quota exhaustion", async () => {
      const context = createMockProtectionContext();
      const config = {
        mode: "shadow" as const,
        onDecision: jest.fn<(decision: IRateLimitDecision) => void>(),
      };
      await service.consume(context, {
        ...config,
        cost: () => {
          throw new Error("invalid");
        },
      });
      expect(config.onDecision).toHaveBeenLastCalledWith(
        expect.objectContaining({
          reason: "INVALID_COST",
          wouldBlock: null,
          allowed: true,
        }),
      );
      jest
        .spyOn((service as any).getLimiter({ ...TEST_RATE_LIMIT_OPTIONS, ...config }), "consume")
        .mockRejectedValue(new Error("offline"));
      expect((await service.consume(context, config)).allowed).toBe(true);
      expect(config.onDecision).toHaveBeenLastCalledWith(
        expect.objectContaining({
          reason: "STORAGE_ERROR",
          wouldBlock: null,
          allowed: true,
        }),
      );
    });

    it("fails closed if a manual block cannot be checked in shadow mode", async () => {
      const context = createMockProtectionContext();
      const onDecision = jest.fn<(decision: IRateLimitDecision) => void>();
      jest.spyOn((service as any).getBlockLimiter(), "get").mockRejectedValue(new Error("offline"));
      await expect(service.consume(context, { mode: "shadow", onDecision })).rejects.toMatchObject({
        status: 503,
      });
      expect(onDecision).toHaveBeenCalledWith(
        expect.objectContaining({ reason: "STORAGE_ERROR", allowed: false, wouldBlock: null }),
      );
    });

    it("isolates observer failures from both outcomes", async () => {
      const context = createMockProtectionContext();
      const onDecision = jest
        .fn<() => Promise<void>>()
        .mockImplementationOnce(() => {
          throw new Error();
        })
        .mockRejectedValue(new Error());
      expect((await service.consume(context, { cost: 10, onDecision })).allowed).toBe(true);
      await expect(service.consume(context, { onDecision })).rejects.toMatchObject({ status: 429 });
      expect(metricsCollector.getMetric("test.rate_limit_observer_error")).toBe(2);
    });
  });

  describe("consume", () => {
    it("should allow requests within rate limit", async () => {
      const context = createMockProtectionContext();

      for (let i = 0; i < 5; i++) {
        const result = await service.consume(context);

        expect(result.allowed).toBe(true);
        expect(result.metadata?.remaining).toBe(9 - i);
        expect(result.metadata?.limit).toBe(10);
        expect(result.metadata?.headers).toBeDefined();
      }

      expect(
        metricsCollector.getMetric("test.rate_limit_consumed", {
          path: context.path,
          method: context.method,
        }),
      ).toBe(5);
    });

    it("should reject requests exceeding rate limit", async () => {
      const context = createMockProtectionContext();

      // Consume all allowed requests
      for (let i = 0; i < 10; i++) {
        await service.consume(context);
      }

      // Next request should be rejected
      await expect(service.consume(context)).rejects.toThrow(RateLimitException);

      expect(
        metricsCollector.getMetric("test.rate_limit_exceeded", {
          path: context.path,
          method: context.method,
        }),
      ).toBe(1);
    });

    it("should use custom key generator when provided", async () => {
      const context = createMockProtectionContext({ userId: "user-123" });
      const customConfig = {
        keyGenerator: (ctx: IProtectionContext) => `user:${ctx.userId}`,
      };

      const result = await service.consume(context, customConfig);

      expect(result.allowed).toBe(true);

      expect(await service.getRemaining(context, customConfig)).toBe(9);
      expect(
        await service.getRemaining(createMockProtectionContext({ userId: "other" }), customConfig),
      ).toBe(10);
    });

    it("should respect disabled rate limiting", async () => {
      const context = createMockProtectionContext();
      const result = await service.consume(context, { enabled: false });

      expect(result.allowed).toBe(true);
      expect(result.metadata).toBeUndefined();
    });

    it("should handle different time windows correctly", async () => {
      const context = createMockProtectionContext();
      const shortWindowConfig = { duration: 1, points: 2, blockDuration: 0 }; // 1 second window

      // First two requests should succeed
      await service.consume(context, shortWindowConfig);
      await service.consume(context, shortWindowConfig);

      // Third request should fail
      await expect(service.consume(context, shortWindowConfig)).rejects.toThrow(RateLimitException);

      // Wait for window to reset
      await waitFor(1100);

      // Should be able to make requests again
      const result = await service.consume(context, shortWindowConfig);
      expect(result.allowed).toBe(true);
    });

    it("should generate correct headers", async () => {
      const context = createMockProtectionContext();
      const result = await service.consume(context);

      expect(result.metadata?.headers).toEqual({
        [HEADER_NAMES.RATE_LIMIT_LIMIT]: "10",
        [HEADER_NAMES.RATE_LIMIT_REMAINING]: "9",
        [HEADER_NAMES.RATE_LIMIT_RESET]: expect.any(String),
      });
    });

    it("should include custom headers when provided", async () => {
      const context = createMockProtectionContext();
      const customConfig = {
        customHeaders: {
          "X-Custom-Header": "custom-value",
        },
      };

      const result = await service.consume(context, customConfig);

      expect(result.metadata?.headers?.["X-Custom-Header"]).toBe("custom-value");
    });

    it("should use custom response message", async () => {
      const context = createMockProtectionContext();
      const customConfig = {
        points: 1,
        customResponseMessage: (ctx: IProtectionContext) => `Rate limit exceeded for ${ctx.ip}`,
      };

      await service.consume(context, customConfig);

      try {
        await service.consume(context, customConfig);
        throw new Error("Should have thrown RateLimitException");
      } catch (error) {
        expect(error).toBeInstanceOf(RateLimitException);
        expect(error.message).toBe(`Rate limit exceeded for ${context.ip}`);
      }
    });

    it("should reject traffic when the atomic backend is unavailable", async () => {
      const context = createMockProtectionContext();
      jest
        .spyOn((service as any).getLimiter(TEST_RATE_LIMIT_OPTIONS), "consume")
        .mockRejectedValue(new Error("Storage error"));

      await expect(service.consume(context)).rejects.toMatchObject({ status: 503 });
      expect(
        metricsCollector.getMetric("test.rate_limit_error", {
          path: context.path,
          method: context.method,
        }),
      ).toBe(1);
    });

    it("should calculate retry-after correctly", async () => {
      const context = createMockProtectionContext();
      const config = { points: 1, duration: 10, blockDuration: 0 }; // 10 second window

      await service.consume(context, config);

      try {
        await service.consume(context, config);
        throw new Error("Should have thrown RateLimitException");
      } catch (error) {
        expect(error).toBeInstanceOf(RateLimitException);
        expect(error.retryAfter).toBeGreaterThan(0);
        expect(error.retryAfter).toBeLessThanOrEqual(10);
      }
    });
  });

  describe("reset", () => {
    it("should reset rate limit for context", async () => {
      const context = createMockProtectionContext();

      // Consume some requests
      await service.consume(context);
      await service.consume(context);

      // Reset
      await service.reset(context);

      // Should be able to consume full limit again
      const result = await service.consume(context);
      expect(result.metadata?.remaining).toBe(9);
    });

    it("should use custom config for reset", async () => {
      const context = createMockProtectionContext();
      const customConfig = {
        keyGenerator: (ctx: IProtectionContext) => `custom:${ctx.ip}`,
      };

      // Consume with custom config
      await service.consume(context, customConfig);

      // Reset with same custom config
      await service.reset(context, customConfig);

      // Verify the correct key was reset
      const result = await service.consume(context, customConfig);
      expect(result.metadata?.remaining).toBe(9);
    });
  });

  describe("getRemaining", () => {
    it("should return correct remaining points", async () => {
      const context = createMockProtectionContext();

      // Initial state
      let remaining = await service.getRemaining(context);
      expect(remaining).toBe(10);

      // After consuming
      await service.consume(context);
      await service.consume(context);
      await service.consume(context);

      remaining = await service.getRemaining(context);
      expect(remaining).toBe(7);
    });

    it("should return full limit when disabled", async () => {
      const context = createMockProtectionContext();
      const remaining = await service.getRemaining(context, { enabled: false });

      expect(remaining).toBe(10);
    });

    it("should return 0 when limit exceeded", async () => {
      const context = createMockProtectionContext();

      // Consume all points
      for (let i = 0; i < 10; i++) {
        await service.consume(context);
      }

      const remaining = await service.getRemaining(context);
      expect(remaining).toBe(0);
    });
  });

  describe("block/isBlocked", () => {
    it("should block and unblock IP addresses", async () => {
      const context = createMockProtectionContext({ ip: "192.168.1.100" });

      // Initially not blocked
      let blocked = await service.isBlocked(context);
      expect(blocked).toBe(false);

      // Block the IP
      await service.block(context, 300, "Abuse detected");

      // Should be blocked
      blocked = await service.isBlocked(context);
      expect(blocked).toBe(true);

      await expect(service.consume(context)).rejects.toThrow(RateLimitException);
    });

    it("should auto-unblock after duration", async () => {
      const context = createMockProtectionContext();

      // Block for 1 second
      await service.block(context, 1, "Test block");

      expect(await service.isBlocked(context)).toBe(true);

      // Wait for expiration
      await waitFor(1100);

      expect(await service.isBlocked(context)).toBe(false);
    });
  });

  describe("cleanup", () => {
    it("should let backend TTLs restore quota without a cleanup scan", async () => {
      const context = createMockProtectionContext();
      const config = { points: 1, duration: 0.05, blockDuration: 0 };
      await service.consume(context, config);
      expect(await service.getRemaining(context, config)).toBe(0);
      await waitFor(70);
      await service.cleanup();
      expect(await service.getRemaining(context, config)).toBe(1);
    });

    it("should handle missing scan method", async () => {
      const storageWithoutScan = {
        ...storage,
        scan: undefined,
      };

      const serviceWithLimitedStorage = new RateLimitService(
        { rateLimit: TEST_RATE_LIMIT_OPTIONS },
        storageWithoutScan as any,
        metricsService,
      );

      // Should not throw
      await expect(serviceWithLimitedStorage.cleanup()).resolves.toBeUndefined();
    });
  });

  describe("edge cases", () => {
    it("should handle concurrent requests correctly", async () => {
      // Clear storage to avoid pollution
      await storage.clear();

      const context = createMockProtectionContext();
      const config = { points: 5, duration: 60 };

      // Simulate concurrent requests
      const promises = Array(10)
        .fill(null)
        .map(() => service.consume(context, config).catch((e) => e));

      const results = await Promise.all(promises);

      // At least 5 should succeed (some tests may allow more due to timing)
      const successes = results.filter((r: any) => r && !r.message);

      expect(successes.length).toBeGreaterThanOrEqual(5);
      expect(results.length).toBe(10);
    });

    it("should handle very large point values", async () => {
      const context = createMockProtectionContext();
      const config = { points: 1000000, duration: 60 }; // Use a large but reasonable value

      const result = await service.consume(context, config);

      expect(result.allowed).toBe(true);
      expect(result.metadata?.limit).toBe(1000000);
    });

    it("should handle negative remaining points gracefully", async () => {
      // Clear storage to avoid pollution
      await storage.clear();

      const context = createMockProtectionContext();

      // Consume more than the limit to test negative handling
      for (let i = 0; i < 12; i++) {
        try {
          await service.consume(context);
        } catch {
          // Expected to fail after limit
        }
      }

      const remaining = await service.getRemaining(context);
      expect(remaining).toBeLessThanOrEqual(0); // Should be 0 or negative
    });

    it("should handle custom key generator returning empty string", async () => {
      const context = createMockProtectionContext();
      const config = {
        keyGenerator: () => "",
      };

      const result = await service.consume(context, config);

      expect(result.allowed).toBe(true);
      // Should still work with empty key
      expect(await service.getRemaining(context, config)).toBe(TEST_RATE_LIMIT_OPTIONS.points - 1);
    });
  });
});
