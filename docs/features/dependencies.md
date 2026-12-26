# Dependency resilience and HTTP clients

Use dependency health to shed optional work, serve stale reads and control outbound calls and long-lived responses.

## Dependency health tracking

The engine helpers are available from the package root and `/standalone`. Nest-specific adapters are imported from the root. Keep monitors and limits shared across requests in the same process.

```ts
import { DependencyHealth } from "@usex/nest-shield/standalone";
const health = new DependencyHealth({ search: ["index"], index: ["database"] }, 20, 0.5);
health.record("database", false);
const state = health.snapshot();
```

Record one boolean result per call or probe. The latest 20 results per dependency determine its own status. At least 50% failures marks it down, including the first failed sample. Unobserved services remain unknown. `affectedBy` lists unhealthy transitive dependencies separately. Cycles are supported. Samples are count-based and do not expire on inactivity, so keep probes current.

## Graceful degradation

Define optional work with `new DegradationPolicy({ photos: 0.6, recommendations: 0.85 }, 0.05)`. Call `update(load)` with a measured fraction between 0 and 1. Features at or above their load threshold are disabled and re-enable below the threshold minus the margin. `run("photos", fetchPhotos, placeholder)` invokes only the selected branch. Keep authorization, required writes and other critical behavior outside this switch.

## Stale fallback

Instantiate `new StaleFallback<Result>(30_000, isUnavailable, 1000)` with a strict classifier for dependency outages. `read(scope, key, load, eligible)` always attempts a live read and returns `{ value, stale }`. A successful eligible value is cloned for up to 30 seconds. An ineligible result clears that entry. Fallback rechecks eligibility. Use cloneable defined values, authorize every request and scope by tenant, permissions and all input variants. Never classify denial or cancellation as an outage. A full live cache rejects additional keys.

## Request hedging

Use `hedgeRead({ safe: true, delayMs: 120, signal }, (attemptSignal, attempt) => readReplica(attempt, attemptSignal))` only for fully authorized, repeatable reads. One extra attempt starts if the first is still pending. Early failure is propagated directly. Once both are active the first success wins, and both must fail for rejection. The loser receives an abort. Forward its signal to the transport. Supply a caller deadline and account for the additional load in capacity budgets.

## Fetch

```ts
import { ConcurrencyLimit, WindowBudget, protectedFetch } from "@usex/nest-shield/standalone";
const get = protectedFetch({
  key: "inventory", pool: new ConcurrencyLimit(10), timeoutMs: 1500,
  budget: new WindowBudget({limit: 60, windowMs: 60_000}, "inventory calls"),
});
export const inventory = () => get("https://inventory.example.org/items");
```

Wrap one trusted dependency per key. The optional second argument replaces the native transport. Capacity is acquired before charging the optional request window. The caller signal and deadline apply through response headers. Fetch still resolves non-2xx responses. Consume or cancel response bodies separately and use a stream budget for large transfers. This wrapper does not implement retries.

## Axios

For Nest `HttpService` import `shieldHttp` from the package root. Use `http.get(url).pipe(shieldHttp({ key: "inventory", pool, budget, timeoutMs: 1500 }))`. Supply the shared limits from the fetch example. Each subscription acquires capacity and charges independently. The operator times out the first response and releases on completion, error or unsubscribe. Place retries outside this operator to charge each attempt. Stream response bodies require separate lifetime management. Install compatible `@nestjs/axios` and `axios` packages in the host.

## Server-sent events

Return `boundedEvents(pool, userId, 120_000, () => events$)` from an `@Sse` handler. A shared `ConcurrencyLimit` controls both total and per-user connections. Acquisition happens on subscription before opening the source. Over-capacity subscriptions error. The stream completes at the absolute lifetime, even when idle. Disconnects, source errors and expiry release capacity. Supply a cold observable with resource teardown and enforce a separate connection-attempt budget for reconnecting clients.

## NestJS Terminus

Import `TerminusModule` from your compatible `@nestjs/terminus` release. In a readiness controller inject its `HealthCheckService` and return `checks.check([shieldIndicator(health, { pool, requireSamples: true })])`. Pass the same DependencyHealth and optional ConcurrencyLimit instances used by the workload.

The synchronous nestshield result contains status, down and unknown dependency counts and a saturated flag. Any down dependency or full global pool fails readiness. Unknowns pass by default to allow warm-up. Enable requireSamples only when samples arrive independently of routed traffic. Keep transient saturation out of liveness checks.
