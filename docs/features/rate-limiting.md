# Rate limiting

NestShield 1.1.0 adds per-request point costs and isolated shadow quotas to the HTTP rate limiter. Existing configurations default to one point per request in enforce mode. No new dependency or counter migration is required.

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
| `keyGenerator` | Synchronous function selecting a counter key from the context. |
| `skipSuccessfulRequests` / `skipFailedRequests` | Refund the original charge on response finish for status codes below 400 or at least 400, respectively. |
| `customHeaders` | Additional headers on accepted enforced requests. |
| `customResponseMessage` | Public quota error text or a function of the context returning that text. Avoid sensitive data. |

## Counters and rollout

- The default key combines HTTP method, route and user ID or IP. A custom key replaces that identity. Use a distinct key prefix for independent experiments.
- Each combination of mode, points, duration and block duration has its own counter namespace. Changing only the cost or policy label retains the existing point balance. Enforce mode preserves the 1.0.0 namespace.
- Memory stores count in one process. Redis and Memcached share atomic charges across instances using the same storage namespace. Shadow traffic still uses storage capacity.
- A shadow rule replaces enforcement for that rate-limit check. It does not evaluate two policies in parallel. Keep mandatory protection in place separately. Shadow sends no rate-limit or custom quota headers and no retry header for simulated rejections.
- Use `await service.getRemaining(context, { mode: "shadow" })` or `await service.reset(context, { mode: "shadow" })` with the same quota and key overrides as the original call. A reset affects only the selected counter. Manual blocks apply across modes.
- Refunds apply only to initially accepted charges when a matching response finishes before reset. A would-be rejection retains its charge, just as an enforced rejection does.
- To enable enforcement, switch to `mode: "enforce"` or remove a local shadow setting when the module defaults to enforce. Existing unexpired enforce counters resume. Shadow balances are never copied. Restore `cost: 1` for the previous charging behavior.
