# Decorators, request information and service APIs

## Route policy

Import protection decorators from the package root or `/decorators`. `RateLimit`, `Throttle`, `CircuitBreaker`, `Overload` accept partial matching configs and set enabled true before applying supplied fields. Passing `{ enabled: false }` disables that mechanism. For rate-limit/throttle/overload, the guard selects method metadata when present, otherwise class metadata, then merges that selection with global defaults. A partial method decorator therefore does not retain class-level fields. The circuit interceptor instead merges global, class, then handler fields. Avoid stacking multiple instances of the same decorator to express several independent budgets.

| Decorator | Meaning |
| --- | --- |
| `@RateLimit({ points, duration })` | Fixed-window quota; seconds |
| `@Throttle({ limit, ttl })` | Separate fixed-window burst quota; seconds |
| `@CircuitBreaker({ timeout, fallback })` | Wrap handler with process-local circuit; timeout milliseconds |
| `@Overload({ maxConcurrentRequests, maxQueueSize })` | Process-local admission and queue |
| `@Priority(number)` | Server-assigned priority metadata; zero is valid |
| `@BypassShield()` | Exempt controller/handler from Shield protection |
| `@Shield(options)` | Combine circuitBreaker/rateLimit/throttle/overload/priority/bypass |

`@Shield({})` does not turn on all mechanisms. To turn the entire installation off use `global.enabled: false`, not the nonexistent public `ShieldOptions.enabled` field. A bypass does not bypass the host's authentication or the guard's earlier shutdown rejection.

Convenience helpers:

- `QuickRateLimit(points = 100, duration = 60, blockDuration?)`
- `QuickThrottle(limit = 100, ttl = 60)`
- `QuickCircuitBreaker(timeout = 3000, errorThresholdPercentage = 50)`
- `ProtectEndpoint({ rateLimit?: {points,duration}, throttle?: {limit,ttl}, circuitBreaker?: {timeout,errorThreshold}, overload?: boolean, priority?: number })`

`ProtectEndpoint` calls its threshold `errorThreshold`, unlike `CircuitBreaker`'s `errorThresholdPercentage`. There is no QuickOverload helper. Explicitly pass blockDuration when its exact behavior matters; QuickRateLimit constructs a field even when its optional argument is undefined, unlike a normal decorator that omits it.

## Identity and budget isolation

The default quota key uses method + matched route template + authenticated userId or IP. Altering an `:id` path parameter or sending X-User-ID does not reset the budget. Ensure authentication has run before the global Shield guard.

A custom keyGenerator replaces that identity string; storage namespace and policy signature still apply. Rate-limit instances are separated by mode/points/duration/blockDuration, and throttles by limit/ttl. Two routes share a custom-key budget only when they also use the same policy signature and backend namespace. Rate-limit and throttle budgets remain separate. Do not suggest arbitrary per-request numeric policies: limiter instances are cached by signature, so unbounded policies can grow memory.

```typescript
import { Controller, Get } from '@nestjs/common';
import { RateLimit, RateLimitInfo, type IRateLimitInfo, type IProtectionContext } from '@usex/nest-shield';

@Controller('reports')
export class ReportsController {
  @Get()
  @RateLimit({
    points: 50,
    duration: 60,
    keyGenerator: (ctx: IProtectionContext) => `reports:${ctx.userId || ctx.ip}`,
  })
  list(@RateLimitInfo() info: IRateLimitInfo | null) {
    return { remaining: info?.remaining, resetAtMs: info?.reset };
  }
}
```

Never use an unvalidated x-api-tier/x-api-key header as authority for a privileged budget. Use identity established by host authentication; bound key cardinality and avoid sensitive raw keys in metrics/logging.

## Request parameter decorators

These read fields attached to the request and return null if absent; they do not run a protection or compute a report.

| Decorator | Request field / expected data |
| --- | --- |
| ShieldContext | shieldContext: IProtectionContext |
| RateLimitInfo | rateLimitInfo: limit/remaining/reset/optional headers and decision metadata |
| ThrottleInfo | throttleInfo: limit/remaining/reset/optional headers |
| CircuitBreakerInfo | circuitBreakerInfo: state/stats/error |
| OverloadInfo | overloadInfo: queueLength/currentRequests/optional capacity, health and wait |
| ShieldMetrics | shieldMetrics: flexible metadata object |

Use nullable `IProtectionContext`, `IRateLimitInfo`, `IThrottleInfo`, `ICircuitBreakerInfo`, `IOverloadInfo`, `IShieldMetrics` annotations. Request-time circuit information is not necessarily the final post-response state. Do not promise ShieldMetrics is always populated simply because metrics are enabled.

`IProtectionContext` requires request, response, handler, class, ip, userAgent, path, method, headers and timestamp. Optional fields include priority, userId and metadata. For non-HTTP jobs construct a meaningful context explicitly; passing only `{ ip }` is not the declared contract.

## Programmatic consumption

Import helpers from **`@usex/nest-shield/core`**, not root. Injecting the exported service class also works for the core services; class and symbol are aliases, not separate instances.

```typescript
import { Injectable } from '@nestjs/common';
import { RateLimitService, type IProtectionContext } from '@usex/nest-shield';
import { InjectRateLimit } from '@usex/nest-shield/core';

@Injectable()
export class WorkBudget {
  constructor(@InjectRateLimit() private readonly limits: RateLimitService) {}

  async reserve(ctx: IProtectionContext, premium: boolean): Promise<void> {
    await this.limits.consume(ctx, {
      enabled: true,
      points: premium ? 1000 : 10,
      duration: 3600,
      blockDuration: 0,
    });
  }
}
```

Service calls do **not** inherit the decorator's implicit enabled true. Pass enabled when global protection is disabled. Calling consume again on a route already metered by the guard consumes again; do this only for an intentional separate budget. Programmatic callers handle result metadata/exceptions and publish their own response headers.

## API map

| Service | Useful public operations and limits |
| --- | --- |
| RateLimitService | `consume(ctx, config?)`, `reset(ctx, config?)`, `getRemaining(ctx, config?)`, `block(ctx, durationSeconds, reason?)`, `isBlocked(ctx)`, `cleanup()` |
| ThrottleService | `consume(ctx, config?)`, `reset(ctx, config?)`, `getStatus(ctx, config?)`, `cleanup()` |
| CircuitBreakerService | `execute(key, handler, ctx, config?)`, `createBreaker`, `getBreaker`, `getState`, `getStats`, `getAllStats`, `healthCheck`, `reset`, `resetAll`, `enable`, `disable` |
| OverloadService | `acquire(ctx, config?)`, `release()`, `getStatus()`, `forceRelease(count?)`; pair every successful enabled acquisition with exactly one release |
| PriorityManagerService | `extractPriority`, `canAcceptRequest`, `acquireSlot`, `releaseSlot`; HTTP lifecycle already owns its slots |
| GracefulShutdownService | Nest lifecycle methods, `isShutdownInProgress()`, `getShutdownStatus()` |
| DistributedSyncService | `broadcastCustomData`, `getActiveNodes`, `getNodeCount`, `getNodeId`, `isLeader`; not a consensus or distributed-lock service |
| MetricsService / ShieldLoggerService | Core observations and structured logging; see observability reference and actual logger methods |

Manual rate-limit blocks use context.ip, even for authenticated user keys. `reset` deletes the selected quota, not the separate IP block. The optional reason argument is currently unused. Cleanup on quota services is a compatibility no-op because backend windows expire automatically.

Core helpers include InjectShieldConfig/Storage/Logger, InjectRateLimit/Throttle/CircuitBreaker/Overload/Metrics/PriorityManager/GracefulShutdown/DistributedSync. `DI_TOKENS` and provider factories are available for explicit Nest DI. Do not override core factories merely to configure normal options. Injection helpers for factories, diagnostics or other subsystems may reference tokens not exported/provided in the chosen module. The composite helpers `InjectProtectionServices`, `InjectAnomalyDetectionServices`, `InjectMetricsServices` explicitly throw "not yet implemented"; use individual providers.

## Error contract

Quota exhaustion raises RateLimitException/ThrottleException (429); overload and open-circuit failures use their corresponding Shield exceptions (503). Backend unavailability is 503. Circuit handler errors can retain their original error/status, and a fallback can return a normal response, so do not classify every circuit failure as 503. Test headers and body at the HTTP layer rather than assuming every service exception has the same serialized shape.
