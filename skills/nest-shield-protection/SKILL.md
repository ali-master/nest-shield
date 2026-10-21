---
name: nest-shield-protection
description: Integrate, configure, debug, or operate @usex/nest-shield in NestJS applications. Use for ShieldModule, Express/Fastify compatibility, Node.js/Bun installation, rate limits and throttling, circuit breakers, overload queues and priorities, Redis/Memcached quotas, DI, graceful shutdown, metrics/exporters, monitoring HTTP/WebSocket APIs, and production verification. Also use when diagnosing unexpected 429/503 responses, bypasses, quota identity, or cluster behavior in NestShield.
---

# NestShield protection and operations

Use the installed package's exported contracts and implementation as the authority. These instructions describe the repository's 1.0.0 implementation, supporting NestJS 10/11/12 and Node.js; they are not promises about future majors. Do not copy older conceptual examples without checking their fields and behavior.

## Workflow

1. **Establish the integration.** Read the application's Nest major, runtime, HTTP platform, module registration, authentication ordering, proxy topology and deployment replica count. Inspect only relevant files. In this repository use the codebase graph first for code discovery; use package/config files directly for version and script information.
2. **Choose the reference before editing.** Read the matching entries below. Resolve public imports and options before generating code; a declared option is not proof that a runtime consumes it.
3. **Register once.** `ShieldModule.forRoot()` or `forRootAsync()` registers a global HTTP guard and interceptors, and imports metrics. Do not add another `APP_GUARD`, manually instantiate its services, or import a second metrics root merely to expose the same measurements. The master switch defaults on, but the four protection mechanisms and metrics default off.
4. **Set a baseline, then route overrides.** Choose a measurable quota, burst window, concurrency budget or dependency failure policy. Decorators enable their mechanism unless explicitly disabled. Test overrides rather than assuming another independent global quota is also consumed.
5. **Preserve trust boundaries.** Derive identity and priority from authenticated server state. Configure only actual trusted proxies. Choose bypasses intentionally; an exempt webhook still needs signature validation and other abuse controls.
6. **Verify the requested path.** Compile examples against public package exports, boot the chosen adapter, and exercise successful, rejected and recovery requests. For shared quotas use two independent instances against a dedicated backend. Report what was actually observed, including skipped integration paths.

## Reference map

| Task | Read |
| --- | --- |
| Installation, Nest peers, Node.js, Express/Fastify, TypeScript and package exports | [Runtime and adapters](references/runtime-and-adapters.md) |
| Defaults, units, all top-level configuration sections, async configuration and unsupported options | [Configuration](references/configuration.md) |
| Route/class decorators, metadata, parameter decorators, keys, service APIs and DI | [Decorators and services](references/decorators.md) |
| Memory/Redis/Memcached/custom storage, cluster boundaries, shutdown and deployment verification | [Storage and scaling](references/storage-and-scaling.md) |
| Collectors/exporters/aggregators, monitoring modules, admin endpoints, WebSockets and expressions | [Observability](references/observability.md) |

For advanced anomaly detectors, training, data collection, notifications and detector management, use the separate `nest-shield-anomaly-detection` skill if available. It distinguishes the advanced module from Shield's basic adaptive service and the metrics anomaly service; they are not interchangeable.

## Minimal integration

```typescript
import { Controller, Get, Module } from '@nestjs/common';
import { BypassShield, RateLimit, ShieldModule } from '@usex/nest-shield';

@Controller('api')
export class ApiController {
  @Get('search')
  @RateLimit({ points: 10, duration: 60 })
  search() { return { ok: true }; }

  @Get('health')
  @BypassShield()
  health() { return { status: 'ok' }; }
}

@Module({
  imports: [ShieldModule.forRoot({
    adapters: { type: 'auto' },
    storage: { type: 'memory' },
    rateLimit: { enabled: true, points: 100, duration: 60 },
  })],
  controllers: [ApiController],
})
export class AppModule {}
```

This gives search its own 10-request window; other protected routes inherit 100. Default identity combines method, matched route template and authenticated `request.user.id` (otherwise framework-resolved IP). Rate limiting and throttling both use **fixed windows**, not token buckets, debounce, or delayed execution.

Regression scenarios for future revisions are in [evals/evals.json](evals/evals.json). These are evaluation prompts and expected assertions, not a claim that a comparative model benchmark has run.

## Completion criteria

- The app builds and boots without duplicate providers or mismatched framework peers.
- The configured quota produces the intended successes, then HTTP 429 and `Retry-After`; backend failure produces HTTP 503, not unlimited admission.
- Overrides, bypasses, identity and proxy behavior match the application's intended policy.
- Concurrency/circuit changes include rejection, completion/error release, and recovery checks; do not equate a successful boot with production load validation.
- Metrics/monitoring work is checked at the actual collector/exporter/receiver boundary and protected by host authentication.
- State the remaining implementation and environment limits. Do not advertise shared circuit state, live policy reload, guaranteed alert delivery, or trained production anomaly models without proving those paths.
