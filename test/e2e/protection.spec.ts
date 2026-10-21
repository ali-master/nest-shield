import { setTimeout as delay } from "node:timers/promises";
import { afterEach, describe, expect, it, vi as jest } from "vite-plus/test";
import {
  Controller,
  Get,
  Module,
  Param,
  Injectable,
  Inject,
  Req,
  Sse,
  ServiceUnavailableException,
} from "@nestjs/common";
import { interval, map, take } from "rxjs";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import { ShieldModule } from "../../src/modules/shield.module.js";
import {
  RateLimit,
  Throttle,
  Overload,
  CircuitBreaker,
  BypassShield,
  Priority,
} from "../../src/decorators/index.js";
import { DI_TOKENS } from "../../src/core/di-tokens.js";
import {
  OverloadService,
  RateLimitService,
  CircuitBreakerService,
  PriorityManagerService,
} from "../../src/services/index.js";
import type { IShieldConfig } from "../../src/interfaces/index.js";

/** Exercises real requests so decorator, adapter, and response lifecycle failures are observable. */
@Controller()
class ProtectedController {
  constructor(@Inject(RateLimitService) readonly rates: RateLimitService) {}

  /** A failed handler uses its configured fallback even while the circuit is open. */
  @Get("fallback")
  @CircuitBreaker({
    volumeThreshold: 1,
    errorThresholdPercentage: 1,
    fallback: () => ({ fallback: true }),
  })
  fallback(): never {
    throw new Error("upstream unavailable");
  }

  /** Successful responses refund their consumed quota after the response finishes. */
  @Get("refund")
  @RateLimit({ points: 1, duration: 60, skipSuccessfulRequests: true })
  refund(): object {
    return { ok: true };
  }

  /** Priority zero is valid and must survive metadata resolution. */
  @Get("priority")
  @Priority(0)
  priority(@Req() request: any): object {
    return { priority: request.shieldContext.priority };
  }

  /** Long-lived SSE responses preserve individual events instead of awaiting stream completion. */
  @Sse("stream")
  @CircuitBreaker({ timeout: 10 })
  stream() {
    return interval(20).pipe(
      take(2),
      map((i) => ({ data: { event: i } })),
    );
  }

  /** Abandoned queued requests must leave the queue without running their handlers. */
  @Get("queued")
  @Overload({ maxConcurrentRequests: 1, maxQueueSize: 3, queueTimeout: 1000 })
  async queued(): Promise<object> {
    await delay(180);
    return { ok: true };
  }

  /** All route parameters share one quota; arbitrary client headers must not change identity. */
  @Get("quota/:id")
  @RateLimit({ points: 2, duration: 60, blockDuration: 0 })
  quota(@Param("id") id: string): object {
    return { id };
  }

  /** Concurrent requests must consume the same burst counter. */
  @Get("burst")
  @Throttle({ limit: 3, ttl: 60 })
  burst(): object {
    return { ok: true };
  }

  /** Circuit state is shared while each invocation keeps its own request data. */
  @Get("circuit/:id")
  @CircuitBreaker({ volumeThreshold: 1 })
  circuit(@Param("id") id: string): object {
    return { id };
  }

  /** A full queue of size zero rejects excess work immediately. */
  @Get("slow")
  @Overload({ maxConcurrentRequests: 1, maxQueueSize: 0 })
  async slow(): Promise<object> {
    await delay(80);
    return { ok: true };
  }

  /** Bypassed requests remain unaffected by globally enabled circuit protection. */
  @Get("bypass")
  @BypassShield()
  bypass(): object {
    return { ok: true };
  }
}

for (const adapter of ["express", "fastify"] as const) {
  describe(`HTTP protection on Bun (${adapter})`, () => {
    let app: INestApplication | undefined;
    let base: string;
    afterEach(async () => {
      await app?.close();
      app = undefined;
    });

    /** Starts an isolated server with real HTTP and no external storage. */
    async function start(config: IShieldConfig = {}): Promise<void> {
      const module = await Test.createTestingModule({
        imports: [
          ShieldModule.forRoot({
            global: { enabled: true, logging: { enabled: false, level: "error" } },
            ...config,
          }),
        ],
        controllers: [ProtectedController],
      }).compile();
      app =
        adapter === "fastify"
          ? module.createNestApplication(new FastifyAdapter(), { logger: false })
          : module.createNestApplication({ logger: false });
      await app.listen(0, "127.0.0.1");
      base = await app.getUrl();
    }

    it("runs fallback for both failed and open circuits", async () => {
      await start();
      for (let i = 0; i < 2; i++) {
        const response = await fetch(`${base}/fallback`);
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ fallback: true });
      }
    });

    it("keeps bypassed routes outside globally enabled circuits", async () => {
      await start({ circuitBreaker: { enabled: true } });
      expect((await fetch(`${base}/bypass`)).status).toBe(200);
      expect(app!.get<CircuitBreakerService>(CircuitBreakerService).getAllStats()).toEqual({});
    });

    it("refunds successful requests after finish", async () => {
      await start();
      for (let i = 0; i < 3; i++) expect((await fetch(`${base}/refund`)).status).toBe(200);
    });

    it("does not turn backend failures into unmetered successful requests", async () => {
      await start();
      const consume = jest
        .spyOn(app!.get(RateLimitService), "consume")
        .mockRejectedValueOnce(new ServiceUnavailableException("storage unavailable"));
      try {
        expect((await fetch(`${base}/quota/backend`)).status).toBe(503);
      } finally {
        consume.mockRestore();
      }
    });

    it("preserves priority zero and releases its capacity once", async () => {
      await start({ advanced: { requestPriority: { enabled: true, defaultPriority: 5 } } });
      const priority = app!.get<PriorityManagerService>(DI_TOKENS.PRIORITY_MANAGER_SERVICE);
      const release = jest.spyOn(priority, "releaseSlot");
      try {
        expect(await (await fetch(`${base}/priority`)).json()).toEqual({ priority: 0 });
        await delay(10);
        expect(release).toHaveBeenCalledTimes(1);
        expect(release).toHaveBeenCalledWith(0);
      } finally {
        release.mockRestore();
      }
    });

    it("streams every SSE event without a circuit timeout", async () => {
      await start();
      const response = await fetch(`${base}/stream`);
      const body = await response.text();
      expect(response.status).toBe(200);
      expect(body).toContain('data: {"event":0}');
      expect(body).toContain('data: {"event":1}');
    });

    it("removes disconnected clients from the admission queue", async () => {
      await start();
      const overload = app!.get<OverloadService>(OverloadService);
      const first = fetch(`${base}/queued`);
      for (let i = 0; i < 50 && !overload.getStatus().currentRequests; i++) await delay(2);
      const controller = new AbortController();
      const queued = fetch(`${base}/queued`, { signal: controller.signal }).catch(() => undefined);
      for (let i = 0; i < 50 && !overload.getStatus().queueLength; i++) await delay(2);
      expect(overload.getStatus().queueLength).toBe(1);
      controller.abort();
      await queued;
      for (let i = 0; i < 50 && overload.getStatus().queueLength; i++) await delay(2);
      expect(overload.getStatus().queueLength).toBe(0);
      expect((await first).status).toBe(200);
      expect(overload.getStatus().currentRequests).toBe(0);
    });

    it("activates decorators and prevents route/header quota evasion", async () => {
      await start();
      const results: number[] = [];
      for (let i = 0; i < 3; i++) {
        const response = await fetch(`${base}/quota/${i}`, {
          headers: { "x-forwarded-for": `192.0.2.${i}`, "x-user-id": `user-${i}` },
        });
        results.push(response.status);
        expect(response.headers.get("x-ratelimit-limit")).toBe(i < 2 ? "2" : null);
        if (i === 2) expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
      }
      expect(results).toEqual([200, 200, 429]);
    });

    it("enforces burst limits under concurrent arrivals", async () => {
      await start();
      const responses = await Promise.all(Array.from({ length: 20 }, () => fetch(`${base}/burst`)));
      expect(responses.filter((r) => r.status === 200)).toHaveLength(3);
      expect(responses.filter((r) => r.status === 429)).toHaveLength(17);
    });

    it("does not replay a previous request through the cached circuit", async () => {
      await start();
      for (const id of ["alice", "bob", "charlie"]) {
        const response = await fetch(`${base}/circuit/${id}`);
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ id });
      }
    });

    it("rejects excess concurrency and releases capacity for the next request", async () => {
      await start();
      const responses = await Promise.all(Array.from({ length: 8 }, () => fetch(`${base}/slow`)));
      expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
      expect(responses.filter((r) => r.status === 503)).toHaveLength(7);
      expect((await fetch(`${base}/slow`)).status).toBe(200);
      expect(
        app!.get<OverloadService>(DI_TOKENS.OVERLOAD_SERVICE).getStatus().currentRequests,
      ).toBe(0);
    });

    it("shares service instances between legacy and symbol injection", async () => {
      await start();
      expect(app!.get(OverloadService)).toBe(app!.get(DI_TOKENS.OVERLOAD_SERVICE));
      expect(app!.get(RateLimitService)).toBe(app!.get(DI_TOKENS.RATE_LIMIT_SERVICE));
    });

    it("respects global disablement and bypass across guards and interceptors", async () => {
      await start({ global: { enabled: false }, circuitBreaker: { enabled: true } });
      expect((await fetch(`${base}/circuit/disabled`)).status).toBe(200);
      expect(
        app!.get<CircuitBreakerService>(DI_TOKENS.CIRCUIT_BREAKER_SERVICE).getAllStats(),
      ).toEqual({});
    });
  });
}

/** Supplies async configuration from an imported provider, without creating duplicate instances. */
@Injectable()
class OptionsFactory {
  calls = 0;
  /** Counts resolutions so configuration side effects run exactly once. */
  createShieldOptions(): IShieldConfig {
    this.calls++;
    return { metrics: { enabled: true, type: "prometheus" } };
  }
}
@Module({ providers: [OptionsFactory], exports: [OptionsFactory] })
class OptionsModule {}

describe("asynchronous module configuration", () => {
  it("resolves useExisting once and exports a functioning metrics collector", async () => {
    const module = await Test.createTestingModule({
      imports: [
        ShieldModule.forRootAsync({ imports: [OptionsModule], useExisting: OptionsFactory }),
      ],
    }).compile();
    try {
      expect(module.get(OptionsFactory).calls).toBe(1);
      expect(module.get<IShieldConfig>(DI_TOKENS.SHIELD_MODULE_OPTIONS).metrics?.enabled).toBe(
        true,
      );
      expect(module.get(DI_TOKENS.METRICS_COLLECTOR)).toBeDefined();
    } finally {
      await module.close();
    }
  });
});

/** Verifies exporters see the same observations recorded by request protection. */
describe("metrics wiring", () => {
  it("shares the live collector with exported metrics providers", async () => {
    const module = await Test.createTestingModule({
      imports: [
        ShieldModule.forRoot({ metrics: { enabled: true, type: "prometheus", prefix: "shared" } }),
      ],
    }).compile();
    await module.init();
    try {
      const metrics = module.get(DI_TOKENS.METRICS_SERVICE);
      metrics.increment("requests", 2);
      const text = await module.get(DI_TOKENS.METRICS_EXPORTER).export();
      expect(text).toContain("shared_requests 2");
      expect(await metrics.exportMetrics("openmetrics")).toContain("# EOF");
      expect((await metrics.exportMetrics("json")).metrics).toEqual(
        expect.arrayContaining([expect.objectContaining({ name: "shared_requests", value: 2 })]),
      );
    } finally {
      await module.close();
    }
  });
});
