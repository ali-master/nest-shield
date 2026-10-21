# Production deployment

NestShield is a NestJS library. Run it inside the application that owns your authentication, proxy policy, request handlers and monitoring access. The repository's Docker image runs the playground for integration testing and private demonstrations.

Read the [compatibility notes](../compatibility.md) before updating an existing deployment. NestJS 10, 11 and 12 are supported with matching companion peers. Node.js 22.18+, 24.11+ and 26 are supported; Bun is optional.

## Application configuration

Use an explicit application/environment namespace shared by every replica. This example uses only supported configuration fields:

```typescript
import { Module } from '@nestjs/common';
import { ShieldModule } from '@usex/nest-shield';

@Module({
  imports: [
    ShieldModule.forRoot({
      global: { enabled: true, logging: { enabled: true, level: 'warn' } },
      storage: {
        type: 'redis',
        options: {
          host: process.env.REDIS_HOST,
          port: Number(process.env.REDIS_PORT ?? 6379),
          password: process.env.REDIS_PASSWORD,
          keyPrefix: 'orders:production',
          maxRetriesPerRequest: 1,
          connectTimeout: 3000,
          commandTimeout: 2000,
          enableOfflineQueue: false,
          lazyConnect: false,
        },
      },
      rateLimit: { enabled: true, points: 100, duration: 60, blockDuration: 0 },
      throttle: { enabled: true, limit: 20, ttl: 1 },
      overload: {
        enabled: true,
        maxConcurrentRequests: 100,
        maxQueueSize: 100,
        queueTimeout: 1000,
        shedStrategy: 'fifo',
      },
      metrics: {
        enabled: true,
        type: 'prometheus',
        prefix: 'orders',
        maxBufferSize: 1000,
      },
      advanced: { gracefulShutdown: { enabled: true, timeout: 15000 } },
    }),
  ],
})
export class AppModule {}
```

Treat the quotas and concurrency values above as example limits, then set them from measurements of your downstream capacity. Redis authentication/TLS and readiness belong to your environment. Supply Redis TLS options when the endpoint requires encryption. To use Memcached, choose `type: 'memcached'` and `options: { servers: 'memcached:11211', keyPrefix: 'orders:production' }`.

In bootstrap, call `app.enableShutdownHooks()`. Do not add a second ShieldGuard. Set the framework's trusted proxy policy to your real proxies and authenticate the user before using their identity for quotas. Keep liveness endpoints small and explicitly use `@BypassShield()` when they must not consume traffic quotas.

Circuit breaking is best enabled on the specific finite request handlers that call unreliable dependencies. Supply downstream request deadlines and cancellation as well: a circuit timeout does not undo work that already started. SSE bypasses the circuit wrapper to preserve streaming.

## Metrics and administration

Inject `DI_TOKENS.METRICS_EXPORTER` for the configured exporter, or `MetricsService` for observations. `MonitoringModule` and `OptionalMonitoringModule` are opt-in and require `ShieldModule` in the same application. They expose configuration and monitoring surfaces; attach your own authorization and network restrictions. Rate limiting is not administrative authentication.

Prometheus/OpenMetrics exports are bounded, and sample-based quantiles cover the retained window. Keep labels bounded (route templates, service, status), not request IDs. CloudWatch credentials use the AWS SDK provider chain and need permission to put metrics in the selected namespace. Failed sends are retried on later flushes, but buffered metrics are not durable storage.

ConfigurationService persists configuration records. It does not dynamically replace route decorators or the guard's boot-time configuration. Deploy policy changes through the application's configuration lifecycle.

## Build and container verification

```bash
npm ci --ignore-scripts
npm run build:all
npm run typecheck:all
npm run lint:all
SHIELD_TEST_REDIS_PORT=6379 SHIELD_TEST_MEMCACHED_PORT=11211 npm test
npm audit --omit=dev

docker build -t nest-shield:local .
docker run --rm -p 127.0.0.1:3000:3000 nest-shield:local
```

The multi-stage Dockerfile installs only production dependencies in the final image, runs as user `node`, and uses `node dist/main.js`. The health check calls `/api/basic/health`. The application uses `HOST` and `PORT`; the container listens on `0.0.0.0`, while the example host mapping keeps the demo private. Do not expose the playground's configuration or simulation routes publicly.

The CI workflow repeats build, typecheck, lint, all tests against Redis/Memcached, dependency audit and a container startup smoke check. A local pass does not mean remote CI or a deployment has run.

## Rollout boundaries

Overload and priority counters are process-local. Shared Redis/Memcached quotas do not limit total cluster concurrency. In-memory counters reset on restart and are unsuitable for shared quotas across replicas. Prefix changes also create fresh quota windows, so roll out namespace and policy changes deliberately.

Set orchestrator termination grace longer than the configured drain timeout and your downstream operation deadlines. Exercise datastore outages and expected peak traffic in staging. Anomaly thresholds require workload-specific calibration; a passing unit suite does not establish detection quality for your traffic.
