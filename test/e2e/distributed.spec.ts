import { setTimeout as delay } from "node:timers/promises";
import { describe, it, expect } from "vite-plus/test";
import { RedisStorageAdapter } from "../../src/storage/redis-storage.adapter.js";
import { MemcachedStorageAdapter } from "../../src/storage/memcached-storage.adapter.js";
import { RateLimitService } from "../../src/services/rate-limit.service.js";
import { ThrottleService } from "../../src/services/throttle.service.js";
import { MockMetricsCollector, createMockProtectionContext } from "../../src/test-utils/mocks.js";
import type { IShieldConfig } from "../../src/interfaces/index.js";

for (const backend of ["redis", "memcached"] as const) {
  const port =
    process.env[backend === "redis" ? "SHIELD_TEST_REDIS_PORT" : "SHIELD_TEST_MEMCACHED_PORT"];
  describe.skipIf(!port)(`${backend} shared counters`, () => {
    it("enforces one quota across independent service instances and isolates namespaces", async () => {
      const prefix = `shield-test-${crypto.randomUUID()}[scope]*`;
      const storage =
        backend === "redis"
          ? new RedisStorageAdapter({ host: "127.0.0.1", port: Number(port), keyPrefix: prefix })
          : new MemcachedStorageAdapter({ servers: `127.0.0.1:${port}`, keyPrefix: prefix });
      const other =
        backend === "redis"
          ? new RedisStorageAdapter({
              host: "127.0.0.1",
              port: Number(port),
              keyPrefix: `${prefix}-other`,
            })
          : new MemcachedStorageAdapter({
              servers: `127.0.0.1:${port}`,
              keyPrefix: `${prefix}-other`,
            });
      const config: IShieldConfig = {
        storage: { type: backend },
        rateLimit: { enabled: true, points: 5, duration: 2, blockDuration: 0 },
        throttle: { enabled: true, limit: 4, ttl: 2 },
      };
      const metrics = new MockMetricsCollector();
      const context = createMockProtectionContext();
      try {
        const increments = await Promise.all(
          Array.from({ length: 20 }, () => storage.increment("counter")),
        );
        expect(Math.max(...increments)).toBe(20);
        expect(await storage.decrement("counter", 3)).toBe(17);
        await storage.delete("counter");
        if (storage instanceof RedisStorageAdapter) {
          await storage.set("object", { nested: { value: 1 } });
          const firstRead = await storage.get("object");
          firstRead.nested.value = 9;
          expect(await storage.get("object")).toEqual({ nested: { value: 1 } });
          const borrowed = new RedisStorageAdapter(storage.getClient());
          await borrowed.onModuleDestroy();
          expect(await storage.ping()).toBe("PONG");
        } else {
          await expect(storage.clear()).rejects.toThrow("cannot safely clear");
        }
        const rates = [
          new RateLimitService(config, storage, metrics),
          new RateLimitService(config, storage, metrics),
        ];
        const throttles = [
          new ThrottleService(config, storage, metrics),
          new ThrottleService(config, storage, metrics),
        ];
        const shadow = { mode: "shadow" as const, cost: 3 };
        await rates[0].consume(context, shadow);
        expect(await rates[1].getRemaining(context, shadow)).toBe(2);
        expect((await rates[1].consume(context, shadow)).metadata?.decision.wouldBlock).toBe(true);
        expect(await rates[0].getRemaining(context)).toBe(5);
        const rateResults = await Promise.allSettled(
          Array.from({ length: 30 }, (_, i) => rates[i % 2].consume(context)),
        );
        expect(rateResults.filter((r) => r.status === "fulfilled")).toHaveLength(5);
        expect(
          rateResults.filter((r) => r.status === "rejected" && r.reason.getStatus() === 429),
        ).toHaveLength(25);
        const throttleResults = await Promise.allSettled(
          Array.from({ length: 30 }, (_, i) => throttles[i % 2].consume(context)),
        );
        expect(throttleResults.filter((r) => r.status === "fulfilled")).toHaveLength(4);
        expect(
          throttleResults.filter((r) => r.status === "rejected" && r.reason.getStatus() === 429),
        ).toHaveLength(26);
        expect((await new RateLimitService(config, other, metrics).consume(context)).allowed).toBe(
          true,
        );
        await rates[0].block(context, 1);
        expect(await rates[1].isBlocked(context)).toBe(true);
        await expect(rates[1].consume(context)).rejects.toMatchObject({ status: 429 });
        await delay(2100);
        expect((await rates[1].consume(context)).allowed).toBe(true);
        expect((await throttles[1].consume(context)).allowed).toBe(true);
        if (storage instanceof RedisStorageAdapter) {
          await other.set("preserved", "unrelated");
          await storage.set("record", "value");
          expect(await storage.scan("record")).toEqual(["record"]);
          await storage.clear();
          expect(await storage.get("record")).toBeNull();
          expect(await other.get("preserved")).toBe("unrelated");
          await other.delete("preserved");
        }
      } finally {
        await storage.disconnect();
        await other.disconnect();
      }
    }, 15000);
  });
}
