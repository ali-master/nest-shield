# Shield configuration: fields, defaults and execution boundaries

`IShieldConfig` from the root or `/interfaces` defines nine optional sections: `global`, `storage`, `rateLimit`, `throttle`, `circuitBreaker`, `overload`, `metrics`, `adapters`, `advanced`. Write real TypeScript with `satisfies IShieldConfig`; do not present pseudo-object syntax such as `enabled?: boolean` as an executable example.

ShieldModule merges defaults by section and each named advanced subsection. It does not recursively merge every nested object (for example logging and adaptiveThreshold). An interface may require fields even where the module supplies defaults: use the exported type as the compiler sees it. Decorators accept partial protection configs.

## Defaults and units

| Section | Enabled by default | Defaults |
| --- | --- | --- |
| global | true | logging enabled, level `info` |
| storage | — | `memory`, adapter prefix `shield` |
| rateLimit | false | points 100, duration 60 **seconds**, blockDuration 60 **seconds**, both skip flags false |
| throttle | false | limit 100, ttl 60 **seconds** |
| circuitBreaker | false | timeout 3000, resetTimeout 30000, rollingCountTimeout 10000 **milliseconds**; threshold 50%, 10 buckets, volume 20, allowWarmUp false |
| overload | false | concurrency 1000, queue 1000, queueTimeout 30000 **milliseconds**, FIFO |
| metrics | false | prometheus, prefix `nest_shield`, exportInterval 60000 **milliseconds** |
| adapters | — | `auto` |
| gracefulShutdown | false | timeout 30000 **milliseconds** |
| requestPriority | false | defaultPriority 5 |
| adaptiveProtection | false | learningPeriod 3600000, adjustmentInterval 60000 **milliseconds**, sensitivityFactor 1.5 |
| distributedSync | false | syncInterval 5000 **milliseconds**, channel `nest-shield:sync` |

Module validation rejects non-finite/negative configured quotas and concurrency/queue sizes, non-positive windows, and too-small queue/shutdown timeouts. Quota services additionally require integer points/limit. Validate deployment inputs instead of relying on permissive `any` callbacks or numeric environment strings.

## global

Fields: `enabled`; `includePaths`, `excludePaths` (arrays of strings or regexes); `bypassTokens`; `errorHandler`; `logging: { enabled, level, customLogger? }`.

- `enabled: false` bypasses guard and circuit/release protection handling. `@BypassShield()` explicitly exempts a route/controller. Shutdown rejection happens before both switches, so they do not guarantee a successful response during draining.
- Strings are exact matches against the adapter-resolved path; regexes are tested with lastIndex reset. Exclusion wins; a nonempty include list excludes nonmatches. These checks use the actual request path (Express request.path / Fastify URL without query), unlike quota identity which uses the matched route template. Account for host prefixes.
- The guard additionally bypasses exact `/health`, `/metrics`, `/status` from its recognized loopback/private IP ranges. Do not treat this as admin authentication or assume the same behavior for `/api/health`.
- `bypassTokens` and `errorHandler` are declared but are not read by the current guard/interceptor path. Do not recommend them as working bypass/authentication/error hooks. Implement host policies explicitly and test them.

The guard also performs hard-coded suspicious-pattern checks and rejects declared Content-Length above 10 MiB on non-bypassed requests, even when all four mechanisms are disabled. These heuristics can affect legitimate requests and do not replace a WAF or actual streamed body-size limits in the host.

## rateLimit and throttle

Rate-limit fields: required `enabled`, `points`, `duration`; optional `cost`, `mode`, `policy`, `onDecision`, `blockDuration`, `keyGenerator`, `skipSuccessfulRequests`, `skipFailedRequests`, `customResponseMessage` (string or context callback), `customHeaders`.

Throttle fields: required `enabled`, `limit`, `ttl`; optional `keyGenerator`, `ignoreUserAgents: RegExp[]`, `customResponseMessage`, `customHeaders`.

Both consume atomic fixed-window quotas. Rate-limit refunds happen on response `finish` while still in the same window: success means status <400, failure >=400. In-flight requests consume allowance temporarily. Throttle has no skip-success/failure options. User-agent exemption trusts a spoofable client string; never use it for privileged access.

Default keys and custom-key policy isolation are explained in [decorators](decorators.md). In enforce mode a storage failure returns 503 and exhaustion returns 429. See [weighted decisions](protection.md) for shadow outcomes. Counter `reset` metadata is epoch milliseconds, while retry delays and quota durations are seconds.

## circuitBreaker

Fields: `enabled`, `timeout`, `errorThresholdPercentage`, `resetTimeout`, `rollingCountTimeout`, `rollingCountBuckets`, `volumeThreshold`, `allowWarmUp`, `warmUpCallVolume`, `fallback(error, args, context)`, `healthCheck(): Promise<boolean>`.

The implementation uses opossum and caches breaker state by key. The HTTP interceptor key is `ControllerClass.handlerName`; programmatic callers choose a stable dependency key. Existing keys keep the original breaker configuration; changing config on a later call is not a policy hot-reload. Each execution still invokes the current request's handler.

Fallback runs on failure/open rejection; its `args` currently receives an empty array. `healthCheck` is used by the service health check and the HTTP guard; a false health result rejects before the circuit interceptor, so its fallback cannot rescue that guard rejection. `warmUpCallVolume` exists in defaults/types but is not forwarded to opossum. Several opossum numeric options use `value || default`, so zero is not a reliable way to disable them. Use `enabled: false` for disabling protection.

## overload and priority

Overload fields: `enabled`, `maxConcurrentRequests`, `maxQueueSize`, `queueTimeout`, `shedStrategy` (`fifo`, `lifo`, `priority`, `random`, `custom`), `priorityFunction`, `customShedFunction(queue)`, `healthIndicator(): Promise<number>`, `adaptiveThreshold`.

- Zero queue capacity rejects immediately when concurrency is full. Work waiting in the queue retains its route policy and cancels on disconnect.
- Concurrency is a shared **process-local** admission count, not an independent semaphore per route. Different route thresholds are applied against that count.
- Queue scheduling supports the named strategies; custom strategy returns a reordered queue. Higher resolved priority is favored by priority scheduling. Inspect the scheduling implementation before designing fairness guarantees.
- Health score can reduce effective capacity. `adaptiveThreshold` requires enabled/minThreshold/maxThreshold/adjustmentInterval; the implemented adjustment uses utilization and queue occupancy. `targetLatency`, `targetCpuUsage`, `targetMemoryUsage` are declared but do not drive that adjustment.
- Queue timeout is adjusted using processing history, so do not promise `queueTimeout` is an exact external deadline. Apply a host/downstream deadline where required.

`advanced.requestPriority` accepts enabled/defaultPriority, optional priorityExtractor, priorityHeader and priorityLevels. Each level has name/value and optional maxConcurrent/maxQueueSize/timeout. Route/class `@Priority` metadata takes precedence and is returned without level mapping. Otherwise, the extractor takes precedence over an explicitly configured header and maps to the closest configured priority value. Use trusted server data, finite values, and nonempty levels. Client priority is not privileged by default. The priority manager accounts for per-level slots; it is not an independent delayed job scheduler, and its queue-related fields are not promises of timed job execution.

## advanced lifecycle, adaptation and synchronization

- `gracefulShutdown`: enabled/timeout plus optional async beforeShutdown/onShutdown. Enable host Nest shutdown hooks and overload admission if relying on its active-work drain. See [storage and operations](storage-and-scaling.md).
- `adaptiveProtection`: enabled/learningPeriod/adjustmentInterval/sensitivityFactor, plus optional anomalyDetection. The basic service and advanced detector module have different APIs. Nested anomaly detector/alert/training interfaces do not establish that Shield wires every field into an operational pipeline. Inspect the actual service and use the anomaly skill before recommending automatic policy changes.
- `distributedSync`: enabled/syncInterval, optional nodeId/channel/onNodeJoin/onNodeLeave/onSyncData. Provides node discovery/heartbeats and Redis pub/sub callbacks. Current config synchronization logs received config, and metric collection is a placeholder timestamp/nodeId payload. It does not synchronize live limiter policy, circuit state or admission capacity.

## Storage, metrics and adapters

`storage` accepts type/options/customAdapter. `adapters` accepts type (`auto`, `express`, `fastify`, `custom`) and customAdapter. Read [storage](storage-and-scaling.md) and [runtime](runtime-and-adapters.md) for supported backends and host behavior.

Metrics fields: enabled/type/prefix/labels/customCollector/exportInterval/buckets/percentiles/flushInterval/maxBufferSize/windowSize/maxWindows/rollingWindowSize/includeTimestamp/includeHelp/groupByName/collectorOptions. Type is prometheus/statsd/datadog/cloudwatch/json/openmetrics/custom. `includeTimestamp`, `includeHelp` and `groupByName` are not forwarded by the module/manager to exporters; direct OpenMetricsExporter supports includeTimestamp, direct JsonExporter supports groupByName, while includeHelp is unused. Some collector-specific settings belong inside collectorOptions; choosing a collector does not automatically expose an HTTP route. See [observability](observability.md) for the collector/exporter split and actual delivery limitations.

## Async configuration without a second instance

```typescript
import { Injectable, Module } from '@nestjs/common';
import { ShieldModule, type ShieldOptionsFactory, type ShieldModuleOptions } from '@usex/nest-shield';

@Injectable()
export class ShieldOptions implements ShieldOptionsFactory {
  createShieldOptions(): ShieldModuleOptions {
    return {
      storage: { type: 'memory' },
      rateLimit: { enabled: true, points: 100, duration: 60 },
    };
  }
}

@Module({ imports: [ShieldModule.forRootAsync({ useClass: ShieldOptions })] })
export class AppModule {}
```

Alternatively use imports/inject/useFactory; the factory signature accepts `unknown[]`, so narrow injected values safely rather than suppressing type errors. `useExisting` reuses an exported options factory from an imported module. `useClass` creates it. Both implement `createShieldOptions()`, synchronously or asynchronously. Configuration resolves once and class/token aliases share instances. Persisting monitoring ConfigurationService records does not replace this boot-time configuration.
