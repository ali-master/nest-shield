# Rate limiting

NestShield 1.1.0 adds per-request point costs, isolated shadow quotas and server-side decisions to the HTTP rate limiter. Existing configurations default to one point per request in enforce mode. No new dependency or counter migration is required.

## Set a points budget

Enable the guard with `ShieldModule.forRoot({ global: { enabled: true } })`. Apply `@RateLimit()` to a controller or handler. The same rate-limit configuration works inside `@Shield({ rateLimit: ... })`. Module-wide `rateLimit` settings require `enabled`, `points` and `duration`. A decorator enables rate limiting by default and accepts partial overrides.

```ts
import { Controller, Get } from "@nestjs/common";
import { RateLimit } from "@usex/nest-shield";

@Controller("reports")
export class ReportsController {
  @Get("export")
  @RateLimit({ points: 10, duration: 60, cost: 4 })
  exportReport() {
    return { accepted: true };
  }
}
```

With a fresh quota, the first two requests leave six and two points. The third attempt takes the total to twelve and receives HTTP 429 with `Retry-After` in seconds. A cost equal to the remaining quota succeeds. An attempted charge larger than the entire budget can exhaust a fresh window.

| Option | Meaning |
| --- | --- |
| `points` | Non-negative integer point budget per key. Zero rejects every positive charge. |
| `duration` | Positive window length in seconds. |
| `blockDuration` | Optional blocking time in seconds after exhaustion. Set zero to use the existing window. |
| `cost` | Positive safe integer or synchronous function from `IProtectionContext` to a positive safe integer. Defaults to 1. |
| `mode` | `"enforce"` by default. Use `"shadow"` to observe a separate quota. |
| `policy` | Optional diagnostic label. It has no effect on counter identity. |
| `onDecision` | Receives a read-only copy of each decision, including rejected requests. |
| `keyGenerator` | Synchronous function selecting a counter key from the context. |
| `skipSuccessfulRequests` / `skipFailedRequests` | Refund the original charge on response finish for status codes below 400 or at least 400, respectively. |
| `customHeaders` | Additional headers on accepted enforced requests. |
| `customResponseMessage` | Public quota error text or a function of the context returning that text. Avoid sensitive data. |

## Calculate a cost and try a policy

```ts
import { Controller, Post } from "@nestjs/common";
import { RateLimit, RateLimitInfo } from "@usex/nest-shield";
import type { IRateLimitDecision, IRateLimitInfo } from "@usex/nest-shield";

function observe(decision: Readonly<IRateLimitDecision>) {
  if (decision.wouldBlock === true) {
    console.info(decision.policy, decision.reason, decision.consumed);
  }
}

@Controller("jobs")
export class JobsController {
  @Post("bulk")
  @RateLimit({
    points: 100,
    duration: 60,
    policy: "bulk-v2",
    mode: "shadow",
    cost: ({ request }) => {
      const items = request.body?.items;
      return Array.isArray(items) ? Math.max(1, items.length * 2) : 1;
    },
    onDecision: observe,
  })
  submit(@RateLimitInfo() info: IRateLimitInfo | null) {
    // Use this information internally. Keep diagnostic fields out of public responses.
    if (info?.decision) console.debug(info.decision.remaining);
    return { accepted: true };
  }
}
```

Guards run before Nest validation pipes. Check the shape of untrusted data and validate the DTO separately. Derive costs from the actual work. Never accept a client-supplied price. The callback runs once per evaluated request. The HTTP body lives at `context.request.body`.

In this example two batches of 30 items cost 60 points each. Both pass the quota check. The second observation contains the following fields, plus the reset time and retry delay.

```json
{
  "policy": "bulk-v2",
  "mode": "shadow",
  "allowed": true,
  "wouldBlock": true,
  "reason": "RATE_LIMIT_EXCEEDED",
  "cost": 60,
  "consumed": 120,
  "limit": 100,
  "remaining": 0
}
```

## Observe a decision

Use `onDecision` to see outcomes before a controller runs, including rejections. NestShield invokes the observer without waiting for its promise. Observer failures increment a metric and leave the verdict unchanged. Keep synchronous work short. For successful evaluations the same decision is available through `@RateLimitInfo()` and `RateLimitService.consume(...).metadata?.decision` after awaiting the result. A disabled or bypassed check produces no decision.

| Reason | Enforce | Shadow |
| --- | --- | --- |
| `WITHIN_LIMIT` | Allow | Allow |
| `RATE_LIMIT_EXCEEDED` | Reject with 429 | Allow and record a would-be rejection |
| `IP_BLOCKED` | Reject with 429 | Reject with 429 |
| `INVALID_COST` | Reject with 503 | Allow without a charge |
| `STORAGE_ERROR` during quota update | Reject with 503 | Allow without a quota verdict |
| `STORAGE_ERROR` checking a manual IP block | Reject with 503 | Reject with 503 |

`allowed` describes this check alone. Other guards, throttling, overload and circuit breakers still apply. `wouldBlock` is null when evaluation fails. `limit` is the configured point budget. `cost`, `consumed`, `remaining`, `reset` (Unix milliseconds) and `retryAfter` (seconds) appear when available. `consumed` includes the current attempt. Decisions precede any response-based refunds. An invalid cost includes a thrown callback, zero, negative, fractional or unsafe values. Configuration and custom key generator errors can still fail a request.

Decisions contain no raw counter key, IP, request body or headers. Treat the policy label and server-side information as internal. NestShield does not append decisions to public errors or response headers. Applications that serialize the entire `@RateLimitInfo()` object will expose its new `decision` field. Return selected fields instead.

## Counters and rollout

- The default key combines HTTP method, route and user ID or IP. A custom key replaces that identity. Use a distinct key prefix for independent experiments.
- Each combination of mode, points, duration and block duration has its own counter namespace. Changing only the cost or policy label retains the existing point balance. Enforce mode preserves the 1.0.0 namespace.
- Memory stores count in one process. Redis and Memcached share atomic charges across instances using the same storage namespace. Shadow traffic still uses storage capacity.
- A shadow rule replaces enforcement for that rate-limit check. It does not evaluate two policies in parallel. Keep mandatory protection in place separately. Shadow sends no rate-limit or custom quota headers and no retry header for simulated rejections.
- Use `await service.getRemaining(context, { mode: "shadow" })` or `await service.reset(context, { mode: "shadow" })` with the same quota and key overrides as the original call. A reset affects only the selected counter. Manual blocks apply across modes.
- Refunds apply only to initially accepted charges when a matching response finishes before reset. A would-be rejection retains its charge, just as an enforced rejection does.
- To enable enforcement, switch to `mode: "enforce"` or remove a local shadow setting when the module defaults to enforce. Existing unexpired enforce counters resume. Shadow balances are never copied. Restore `cost: 1` for the previous charging behavior.

## Metrics and verification

`rate_limit_consumed` and `rate_limit_exceeded` count enforced requests. `rate_limit_shadow_consumed` and `rate_limit_shadow_would_block` count the corresponding simulated outcomes. These counters count requests even when each request costs several points. Use decision fields for point totals. Watch `rate_limit_invalid_cost`, `rate_limit_error`, `rate_limit_shadow_error`, `rate_limit_observer_error` and `rate_limit_refund_error` during rollout.

Run `npm test` for the service and HTTP suites. To include distributed tests, point the test process at isolated local instances.

```sh
SHIELD_TEST_REDIS_PORT=6379 SHIELD_TEST_MEMCACHED_PORT=11211 npm test
npm run test:package
```

The package check installs temporary consumers for Express and Fastify on the supported NestJS versions and exercises the packed library locally.
