# Storage, scaling and production verification

## What is actually shared

This table describes the built-in HTTP module. The separate 3.0.0 engine offers explicit DistributedConcurrency and DistributedCircuitBreaker instances over RedisState. Switching the module's storage does not create either instance.

| State | memory | Redis / Memcached |
| --- | --- | --- |
| Rate-limit and throttle counters | Per process | Atomic shared counters when namespace/policy/key match |
| Manual IP blocks | Per process | Shared backend counter |
| General stored records | Per process | Shared storage |
| Circuit breakers | Per process | Still per process |
| Overload queues and active count | Per process | Still per process |
| Priority slots | Per process | Still per process |
| Detector models/history | Depends on detector/service in memory | Not made distributed by selecting Shield storage |

N replicas with memory can admit roughly N times a quota. Shared quotas do not provide a cluster-wide semaphore, shared breaker, or exactly-once job execution. Redis/Memcached outages fail closed with HTTP 503 for enforced quota consumption; do not silently substitute memory in production and claim the same global budget.

## Built-in backends

```typescript
import { ShieldModule } from '@usex/nest-shield';

export const RedisShield = ShieldModule.forRoot({
  storage: {
    type: 'redis',
    options: { host: '127.0.0.1', port: 6379, keyPrefix: 'orders-production' },
  },
  rateLimit: { enabled: true, points: 100, duration: 60 },
  throttle: { enabled: true, limit: 10, ttl: 1 },
});
```

Use one registration in the application. The Redis limiter reuses the adapter's ioredis client. Configure authentication/TLS/timeouts via the adapter's supported options and the deployment's secret provider, not committed credentials. If supplying an existing client, pass the client directly as the RedisStorageAdapter constructor argument (the constructor accepts RedisStorageOptions or Redis): the caller retains connection ownership and must close it.

Memcached alternative config is `storage: { type: 'memcached', options: { servers: '127.0.0.1:11211', keyPrefix: 'orders-production' } }`. It uses memjs with a rate-limiter client bridge: **both rate limiting and throttling are distributed**, not a memory fallback. Validate your managed server's authentication/network configuration separately.

Built-in adapters default to prefix `shield`; the rate-limiter factory falls back to `nest-shield` only when the adapter provides no prefix. Use the same explicit prefix across replicas and a distinct prefix across environments/apps. Policy signatures also affect keys. Changing a prefix or policy can start new windows during a rolling deployment; coordinate migration instead of promising counter continuity.

Memory uses node-cache for general records while quota windows are maintained by the limiter. Shared general storage and atomic quota state are not interchangeable abstractions.

## Custom storage and cleanup

`IStorageAdapter` requires async get/set/delete/increment/decrement/exists/expire/ttl. Optional members are clear/mget/mset/scan/getClient/getKeyPrefix/getRateLimiterClient. TTL inputs are seconds. Implement the required semantics and test expiration and atomicity explicitly.

`storage: { type: 'custom', customAdapter }` works for general storage, but the current quota factory accepts **only memory, redis and memcached**. A custom adapter does not automatically enable rate/throttle support and raises ConfigurationException when the factory is used. Do not promise a custom database limiter without implementing and testing a supported atomic integration.

Redis clear uses namespace-scoped scanning/deletion. Memcached clear refuses a server-wide flush because it cannot safely enumerate only this namespace. Do not use FLUSHALL, flush_all, or broad key deletion as test setup on a shared backend. Use dedicated test servers and an isolated prefix; account for externally owned clients when closing an app.

## Distributed synchronization

`advanced.distributedSync` supports enabled, nodeId, syncInterval, channel and node/callback hooks. With Redis it uses pub/sub; without pub/sub it stores messages but does not establish an equivalent consumer broadcast path. Node discovery depends on storage scan support. Use a namespace **and** a deployment-specific pub/sub channel for isolation.

`isLeader()` picks the lexicographically first observed node ID; it is not consensus, fencing or a safe distributed lock. Metric sync currently sends timestamp/nodeId and stores received records; config sync logs updates. Neither rewrites boot-time policy. Use synchronization only for the implemented observations/callbacks, not shared protection guarantees.

## Shutdown and deployment

Enable `advanced.gracefulShutdown: { enabled: true, timeout: 30000 }` and call `app.enableShutdownHooks()` in the host. Enable overload admission if relying on the active-work count. The service stops new admission through guard checks and waits for admitted work/callbacks up to its budget; it does not install process handlers or call process.exit. A deadline does not cancel arbitrary ongoing side effects. Coordinate readiness removal and the orchestrator's termination grace period with this drain.

The repository Dockerfile runs compiled playground JavaScript with Node.js as an unprivileged user. It is a demonstrator, not a secured public administration server. Monitoring/configuration and attack-simulation endpoints require host authentication/network policy. Do not claim library protection replaces WAF, authentication, authorization or volumetric DDoS mitigation.

## Verification plan

Choose tests matching the changed behavior:

1. A fresh fixed quota of N yields N successes then 429 with retry timing; a new identity/route follows the intended isolation.
2. Parameter changes and spoofed identity/forwarding headers do not reset quotas; trusted proxy/auth middleware ordering does what the host intends.
3. Two independent services/app instances using the same Redis/Memcached prefix share one budget under concurrent requests. Repeat with backend unavailable and expect 503.
4. Request refunds occur after completion, not before; a late response cannot reward the next window.
5. Slow concurrent work fills the configured admission/queue budget, excess work rejects, success/error/disconnect release once, and abandoned queued work never runs.
6. Repeated failures open the circuit, fallback works while open, recovery closes it, and different request arguments never reuse the first handler.
7. Shutdown stops admission and drains actual work within the budget; test streaming separately because SSE skips the circuit wrapper.
8. Scrapes/transport receivers expose real metrics and admin access is restricted; persistence changes are not mislabeled as live guard updates.

Repository distributed tests use `SHIELD_TEST_REDIS_PORT` and `SHIELD_TEST_MEMCACHED_PORT` with `npm run test:e2e`. Missing environment variables skip those tests; report skips honestly. For code changes also run applicable unit/build/type checks and packed consumer tests. Documentation-only changes can use frontmatter/link checks and compiled examples without rerunning the full backend matrix.

Audit the **host** dependency graph. Workspace npm overrides are not inherited by package consumers; Nest 10 compatibility does not remove upstream advisories. Do not convert historical local test evidence into claims of remote CI, deployment, throughput, failover, external telemetry delivery or trained anomaly accuracy.

## Source anchors for future updates

Verify behavior in `src/storage/*-storage.adapter.ts`, `src/storage/rate-limiter.factory.ts`, `src/services/{rate-limit,throttle,overload,circuit-breaker,priority-manager,graceful-shutdown,distributed-sync}.service.ts`, `src/guards/shield.guard.ts`, and `src/interceptors/`. Validate exports against package.json and `src/index.ts`; use public package imports in consumer examples. `test/e2e` and `scripts/check-package.mjs` provide executable behavioral evidence.
