---
name: nest-shield-resilience
description: "Tune NestShield engine rate algorithms, fairness, concurrency, retry budgets and timeouts. Use for downstream HTTP resilience, cancellation, hedging, fallback, circuit recovery, load shedding or backpressure."
---

# NestShield Traffic and Resilience

## Locate the bottleneck

Measure arrival rate, active work, backlog, tail latency and which resource is scarce. Pick a unit before tuning. A rate counter limits starts, a slot limits simultaneous work and a waiting queue consumes memory. Scope all three to a real dependency or tenant.

- Use the engine for programmatic admission and the root `Bulkhead`, `Retry`, `Timeout` or `Coalesce` decorators on async Nest methods. Keep state outside request handlers.
- Use [Admission and recovery choices](references/resilience.md) to choose an algorithm, failure classifier and deadline. Check the installed surface before using newer adaptive controls.
- Trace a single request across retries. State whether the outer budget charges one operation or each attempt. Acquire a dependency slot for the actual call. Release it after the underlying work settles, including on error. Avoid sleeping inside a scarce slot.

Verify a burst at the boundary, a second tenant, a saturated dependency, cancellation, an open breaker and successful recovery. Record maximum in-flight work and actual outbound calls.

## Check the contract

```ts
import assert from "node:assert/strict"
import { CompositeRateLimit, TokenBucket, Gcra, BudgetExceeded } from "@usex/nest-shield/standalone"

const bucket = new TokenBucket(2, 1, 60000)
const pacing = new Gcra(60000)
const limit = new CompositeRateLimit(bucket, pacing)
limit.consume("reports")
assert.throws(() => limit.consume("reports"), BudgetExceeded)
assert.equal(bucket.consume("reports"), 0)
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
