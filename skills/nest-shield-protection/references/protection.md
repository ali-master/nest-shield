# Weighted decisions and version checks

## Trace one request

Read the resolved package version, selected HTTP adapter, module defaults and handler metadata. Inspect the exported declarations in the application. This checkout can expose APIs ahead of its manifest. Keep the existing guard registration and identify the first check that actually rejected the request.

On the 3.0.0 line, choose a fixed-window `@RateLimit` with integer `points`, `duration` in seconds and a positive safe integer `cost` or synchronous cost function. A policy label appears in diagnostics. It does not create an isolated balance. Mode, points, duration, block duration, storage namespace and the resolved key distinguish counters. Bound any request-derived cost and reject malformed input deliberately.

```ts
import { Controller, Get } from "@nestjs/common"
import { RateLimit } from "@usex/nest-shield"

@Controller("reports")
export class Reports {
  @Get("export")
  @RateLimit({ points: 10, duration: 60, cost: 4, policy: "report-export" })
  run() { return { ok: true } }
}
```

## Prove the behavior

Use one identity and a clean window. Expect HTTP 200, 200, 429 with Retry-After for the example. Test another identity and recovery. Install an `onDecision` observer for rejected attempts. A controller parameter cannot observe requests that never reached the handler. Keep observer work short and remove identifiers before logging.

| Observation | Enforce | Shadow |
| --- | --- | --- |
| Exhausted point budget | 429 | Allow with wouldBlock |
| Invalid cost or quota update error | 503 | Allow with no reliable verdict |
| Manual IP block | 429 | 429 |
| Failure checking a manual block | 503 | 503 |

Shadow uses separate counters and replaces enforcement for this one rule. Keep mandatory limits elsewhere. It cannot silence other guards. Decisions precede completion-based refunds. Test the returned metadata and status independently.

## Development checkout

For the proposed 3.1.0 stack, confirm `Protect` in the root declarations before using it. It wraps async methods with a per-instance token bucket, concurrency, optional ledger-backed settlement and timeout. Its bucket takes capacity and refill, while HTTP `RateLimit` uses points and seconds. Use an execute wrapper for distributed concurrency. Keep the Nest interceptors when using circuit metadata. Do not charge the same operation twice through both paths.
