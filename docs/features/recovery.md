# Advanced resilience

Critical priority.

## Deadline Propagation

Wrap each handler with `withRequestDeadline(2000, incoming, async signal => fetch(url, {signal, headers: deadlineHeaders()}))`. The x-shield-deadline header carries absolute Unix milliseconds. The earliest local, inherited or received deadline wins. Strip untrusted external values and keep clocks synchronized. Invalid or elapsed deadlines reject before work starts. Ignore malformed requests at your HTTP boundary.

## Adaptive Concurrency

Share `new AdaptiveConcurrency(200, 32, 2)` per dependency. Each run(work) measures elapsed milliseconds, starting at two slots. A successful call within 200 ms adds one slot up to 32. Slower or failed calls reduce capacity by 30 percent down to the minimum. Existing work drains naturally. Saturation rejects immediately. Use observe(ms) only for external samples that have not already passed through run.

## Gradient-Based Limiting

Use `new GradientLimit(100, 0.1)` with interval averages. observe(latencyMs, inFlight) compares the prior smoothed baseline with current latency. A ratio below 0.9 signals saturation. Use the returned bounded limit for new admissions. Avoid mixing endpoints with different latency profiles and reset the instance after workload changes.

## Retry-After Awareness

Set `retryAfter: error => readHeader(error, "retry-after")` on retryOperation for eligible retries. Supply your own response header accessor. Decimal seconds and canonical HTTP dates set a minimum delay after jitter. Invalid or past values add no delay. If the required delay exceeds maxDelayMs the original error propagates. This option does not change the error classifier.

## Retry Storm Prevention

Create one `new RetryStormGuard(2, sharedBudget)` per dependency. Wrap each incoming operation in `guard.run(handler)` and pass the same guard as the retry budget to nested operations. The async context reserves an attempt before awaiting the shared budget, even on denial. Outside a request it denies retries. Use a distributed budget for cross-process limits.

## Fallback Chains

Call `fallbackChain([primary, replica, cache], isTransient, signal)` for equivalent reads. A false predicate propagates the original error and total exhaustion throws AggregateError in attempt order. Cancellation also discards late results. Pass the same signal into the underlying clients to interrupt work.

## Circuit Breaker Recovery Ramp

Share `new RecoveryRamp(20, 30000)` per process and dependency. Call `recover()` once on a breaker transition from half-open to closed. Wrap traffic in `run(task)` to start at one concurrent call and linearly restore full capacity over 30 seconds. Excess calls reject immediately and existing work drains normally.

## Dependency-Aware Load Shedding

Before dispatch, evaluate `dependencyAdmission(health, ["checkout"])` and shed when allowed is false. The blocked list includes required services affected by a failed descendant. A third argument of true tolerates registered but unsampled requirements during warmup. Missing names always block. Register unrelated routes separately.
