# Rate limiting

NestShield 1.1.0 adds per-request point costs to the HTTP rate limiter. Existing configurations default to one point per request. No new dependency or counter migration is required.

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
| `keyGenerator` | Synchronous function selecting a counter key from the context. |
| `skipSuccessfulRequests` / `skipFailedRequests` | Refund the original charge on response finish for status codes below 400 or at least 400, respectively. |
| `customHeaders` | Additional headers on accepted enforced requests. |
| `customResponseMessage` | Public quota error text or a function of the context returning that text. Avoid sensitive data. |
