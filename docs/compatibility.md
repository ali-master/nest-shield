# Runtime and NestJS compatibility

NestShield supports NestJS 10, 11 and 12 on Node.js 22.18+, 24.11+ and 26. Bun 1.4.3+ is an optional runtime, not an installation or build requirement. The root and playground share `package-lock.json` and use NestJS 11. Version 12 is not required. Dependency versions were checked against the registry on October 21, 2026.

## Nest companion packages

Install companion peers matching the Nest major already used by the application. They are peers because bundling another Nest installation can split dependency injection and decorator metadata. They are required because public entrypoints import them. The HTTP platform is supplied by the application: choose one. Neither platform is a Shield dependency or peer, avoiding npm resolving an unused platform from another Nest major.

| Package | NestJS 10 | NestJS 11 | NestJS 12 |
| --- | --- | --- | --- |
| common, core, websockets, platform-socket.io | 10.4.22 | 11.2.7 | 12.2.0 |
| platform-express **or** platform-fastify | 10.4.22 | 11.2.7 | 12.2.0 |
| @nestjs/event-emitter | 3.1.0 | 12.0.1 | 12.0.1 |
| @nestjs/schedule | 6.1.3 | 12.0.2 | 12.0.2 |
| @nestjs/swagger | 8.1.1 | 11.4.7 | 12.0.2 |
| TypeScript in the isolated consumer | 7.0.2 | 7.0.2 | 6.0.3 |

The NestJS 11 workspace also supports event-emitter 3.1.0 and schedule 6.1.3. Swagger 12 declares a TypeScript 5/6 peer range, so its consumer uses TypeScript 6 instead of bypassing npm peer validation. Do not use `--force` or `--legacy-peer-deps` to mix incompatible framework majors.

For example, in an existing NestJS 10 application:

```bash
npm install @usex/nest-shield @nestjs/event-emitter@3 @nestjs/schedule@6 @nestjs/swagger@8 @nestjs/websockets@10 @nestjs/platform-socket.io@10
# Keep the application's platform-express@10 or platform-fastify@10.
```

## What this project does

`ShieldModule` installs a global HTTP guard and interceptors. The guard resolves route decorators, identifies the client, consumes atomic rate/throttle counters and admits work through the overload and priority services. The circuit interceptor wraps each request with shared circuit state. Response completion, errors and disconnects release admission capacity. Metrics, anomaly detection and optional monitoring expose observations about those services.

Memory counters are local to one process. Redis and Memcached counters are shared across instances using the same namespace. Overload queues, circuit state and request priorities are process-local; distributed quota enforcement does not turn these into a cluster-wide semaphore.

## Commands

Run from the repository root:

```bash
npm ci
npm run build:all
npm run typecheck:all
npm run lint:all
npm test
npm run test:package
SHIELD_TEST_REDIS_PORT=6379 SHIELD_TEST_MEMCACHED_PORT=11211 npm run test:e2e
npm audit --omit=dev
npm start --workspace playground
# Optional Bun runtime, using the same compiled JavaScript:
npm run start:bun --workspace playground
SHIELD_TEST_BUN=1 npm run test:package
```

Tests run with Vite+'s Vitest runner under Node.js. TypeScript compiles the fixtures first to preserve Nest decorator metadata. Distributed tests skip when their port variables are absent; CI provides both backends. `npm run test:package` packs the actual release artifact and installs six independent consumers with npm, covering both platforms on NestJS 10, 11 and 12. It checks TypeScript, all public entrypoints via ESM and CommonJS, monitoring, rate limits and native request/reply integration. Set `SHIELD_TEST_NEST=10,11` to narrow a local check. Release scripts publish explicitly and are not part of verification.

## Changes applications must account for

- The library emits native ESM with explicit `.js` imports and Node-compatible declarations. Non-Nest runtime dependencies remain regular dependencies; Nest companions are version-matched peers. Bun is optional.
- The Express and Fastify Nest platforms belong to the host application: install only the chosen platform. Shield uses Nest's adapter identity by default and rejects explicit mismatches at startup. Public adapter declarations use structural HTTP types, so an Express consumer does not need Fastify declarations or vice versa. See [adapter setup](http-adapters.md), including the required `@fastify/static` dependency when serving Swagger UI on Fastify.
- `@RateLimit()`, `@Throttle()`, `@Overload()` and `@CircuitBreaker()` enable their protection unless explicitly given `enabled: false`. `global.enabled: false` and `@BypassShield()` apply to guards and interceptors together. `ShieldModule` already installs the global guard: do not register a second instance.
- Default quota keys use the matched route template, method and authenticated `request.user.id` or framework-resolved client IP. Changing a path parameter or sending `X-User-ID` cannot create a fresh quota. Configure Express/Fastify proxy trust for your actual proxy network; arbitrary forwarded headers are not trusted by the adapter.
- Rate limits and throttling use atomic fixed-window counters. Redis and Memcached failures return HTTP 503 instead of allowing unmetered traffic. Exhausted quotas return HTTP 429 with `Retry-After`. Successful/failed-request refunds happen after response completion; an in-flight request still temporarily consumes quota.
- Storage prefixes default to `shield`. Counters include that namespace. Existing deployments may start new quota windows on migration: coordinate rollout across replicas and use the same explicit prefix. Redis clearing is namespace-scoped; Memcached `clear()` now refuses a server-wide flush. An externally supplied Redis client remains owned by its caller.
- `maxQueueSize: 0` disables waiting. Queued requests retain their own limit configuration and disconnects remove abandoned entries. Priority slots release exactly once, including priority zero. Overload priority uses resolved server-side context; client priority headers require an explicit trusted extractor/header policy.
- Each circuit invocation uses the current request handler. Fallback still runs while the circuit is open. SSE endpoints bypass the circuit wrapper to preserve streaming; their rate/throttle/admission protections remain active. A timeout does not cancel arbitrary handler side effects: downstream operations need their own cancellation and deadlines.
- Async module configuration resolves once; class and symbol injection share service instances. Exported metric collectors observe the same data as request protection. Monitoring registration completes before Nest consumes module metadata, and monitoring uses the configured Shield storage.
- Monitoring expressions accept bounded scalar arithmetic, comparison and boolean expressions such as `value > 100 && labels.region == 'eu'`. Function calls, computed properties, assignment and prototype/accessor traversal are rejected. Rewrite previous executable JavaScript rules before deploying.
- Monitoring CPU usage is the measured percentage of one CPU core over the sampling interval. Unsupported network counters return `null` with `available: false`; they no longer report random numbers.
- Prometheus/OpenMetrics output has real line breaks and escaped labels. Histogram totals and buckets remain cumulative while retained samples and series are bounded. Summary quantiles describe the retained sample window. CloudWatch uses the AWS SDK, serializes sends and retains failed batches; when its bounded buffer fills, it drops the oldest pending metric with a warning.
- Graceful shutdown uses Nest lifecycle hooks and the admitted overload count. Enable `app.enableShutdownHooks()` in the host application. It does not install its own process signal handlers or terminate the process. Enable overload admission when relying on Shield's active-work drain.

## TypeScript consumer settings

Use `module: "NodeNext"`, `moduleResolution: "NodeNext"`, `experimentalDecorators: true`, `emitDecoratorMetadata: true` and `types: ["node"]`. Compile application TypeScript before running `node dist/main.js`. No Bun globals or TypeScript runtime loader are needed. The checks use `skipLibCheck: true` to isolate application type safety from third-party declaration incompatibilities; public Shield declarations are still exercised by typed consumers. CommonJS consumers need a supported Node version with `require(esm)` support.

## Dependency security

Run `npm audit --omit=dev` for the selected application dependency graph. Supporting NestJS 10 does not remove upstream security advisories in that major, Express 4/Fastify 4 and older companion packages. The playground uses NestJS 11 instead of making these older dependencies its default deployment. Keep the host application's framework security policy independent of this compatibility matrix.

`basic-ftp` is overridden to 6.2.3 because release-it's transitive get-uri range selects a vulnerable major. Vite/Vitest overrides follow the [Vite+ installation guide](https://www.viteplus.dev/guide/local-cli) to share one runner and avoid peer-resolution failures with npm.

The workspace also overrides NestJS 11's pinned Fastify to 5.12.7 and Swagger 11's js-yaml to 5.5.0. These fix known advisories without requiring NestJS 12. npm overrides are application-owned and are not inherited by consumers of a published library; audit and patch the host application independently.

Relevant upstream advisories: [Engine.IO protocol handling](https://github.com/advisories/GHSA-2gc4-cqfq-p2gv), [find-my-way HTTP/2 routing](https://github.com/advisories/GHSA-c96f-x56v-gq3h), [basic-ftp listing parser](https://github.com/advisories/GHSA-c475-qrg2-pj4r).

## Evidence and limits

CI runs builds, typechecks, lint, unit/integration tests and isolated package consumers on Node.js 22, 24 and 26. It also checks Bun as an optional runtime and boots the unprivileged Node.js Docker image with both HTTP platforms. A local pass does not establish that remote CI or production deployment has run.

Local verification on October 21, 2026 covered all six Nest/platform combinations on Node.js 22.23.2, 24.22.0 and 26.3.0, plus Bun 1.4.3. All 13 public entrypoints loaded through ESM and CommonJS, and each isolated application returned HTTP 200, 200, 429 for its two-request quota without installing the other HTTP platform. Both workspace builds and typechecks passed. The 224-test suite passed with dedicated Redis and Memcached instances. `npm audit --omit=dev` reported zero vulnerabilities for the default workspace graph.

The Node.js 24 container built with `npm ci`, ran as UID 1000 without a Bun executable, returned HTTP 200 for health, API, OpenAPI and Swagger UI on both platforms, and stopped with exit code zero. Lint passed with warnings and no errors. CI has been configured but has not been run remotely from this checkout.

Regression suites exercise actual HTTP requests on Express and Fastify, proxy trust enabled/disabled, request data and cookies (including malformed encoding), response headers, concurrent quota consumption, handler identity, open-circuit fallback, refunds, SSE, admission release, abandoned queues, async DI, monitoring registration, safe expressions and metrics formatting. Distributed tests use real Redis and Memcached instances and independent limiter services. CloudWatch transport tests use a mocked AWS SDK boundary and verify retry retention.

The Docker image builds and runs the compiled playground using Node.js, as an unprivileged user, without Bun. It is a demonstration service with configuration and attack-simulation endpoints, not a public administration server. Protect monitoring/configuration HTTP and WebSocket access in the host application. Changes to ConfigurationService records are stored configuration records; they do not automatically rewrite the guard's boot-time policy.

These checks do not establish a production throughput target, train anomaly models for your traffic, or verify an AWS account, external StatsD/Datadog delivery, Redis failover, a managed Memcached cluster, or a production Kubernetes deployment. Validate those environment-specific paths before rollout. Older conceptual examples in the documentation may contain options not present in the exported interfaces; use the current TypeScript contracts and [production configuration](deployment/production.md) as the implementation reference.
