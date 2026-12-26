# Admission and recovery choices

## Engine choices in 3.0.0

| Requirement | Start with | Trade-off |
| --- | --- | --- |
| Exact rolling limit | `SlidingWindowLog(limit, windowMs)` | Stores accepted events |
| Bounded rolling state | `SlidingWindowCounter(limit, windowMs)` | Approximates the previous window |
| Refill with bursts | `TokenBucket(capacity, refill, intervalMs)` | Starts full |
| Separate start times | `Gcra(spacingMs, burst)` | Rejects early calls instead of queueing |
| Pace a bounded queue | `LeakyBucket(spacingMs, capacity)` | Waiting adds latency |
| Enforce several algorithms together | `CompositeRateLimit(...rules)` | Requires distinct local limiters |
| Active calls or queued work | `ConcurrencyLimit`, `FairQueue`, `BulkheadPolicy` | Partition by stable keys and cap waiting |

Use `BurstLimit` for short and sustained allowances, `CapacityRate` for sampled utilization and `BandwidthLimit` for actual stream bytes. Use `schedulePolicy` or `geoPolicy` only with a defined clock or trusted location. For pull-based workloads use `consumeWithBackpressure`. `ResponseCharger` and `QuotaBorrowing` require explicit attribution when work finishes. These objects are local. Sharing a Redis HTTP adapter does not move them to Redis.

## Bound the complete operation

- Establish a request deadline with `withRequestDeadline`. Forward remaining time with `deadlineHeaders` and pass the active signal to the driver. A timeout alone does not stop work. Use `protectedFetch` or the Nest `shieldHttp` path for the installed HTTP client. For SSE use `boundedEvents` and release capacity on disconnect.
- In `retryOperation`, attempts includes the first call. Retry transient errors only on repeatable operations. Bound extra calls with `RetryBudget`, apply jitter, honor `retryAfterMs` within the remaining deadline and use `RetryStormGuard` for amplification. Use `hedgeRead` only for safe reads. Cancel losers.
- Coalesce only equivalent, equally authorized requests. Partition `StaleFallback` by authorization context and bound staleness. Try a finite `fallbackChain`. Record dependency outcomes in `DependencyHealth` and propagate failures with `dependencyAdmission`. Expose relevant signals through `shieldIndicator` for Terminus.
- Tune `AdaptiveConcurrency` or `GradientLimit` from comparable samples. Apply `RecoveryRamp` on the transition back to closed. Measure recovery while real backlog drains.

## Development exports

**3.3.0** adds `RetryAllowance`, `partitionedRun` and `queueTimeout`. Divide the remaining allowance across parallel branches. A zero queue timeout means reject.

**3.6.0** adds `WeightedQueue`, `PriorityQueueWithAging` and `ReservedSlots`. Use the tightest applicable ceiling from `loopCapacity`, `memoryCapacity`, `cpuCapacity` and `predictiveLimit`. Respect fractional container CPU limits. Use `latencyPressure` on recent p95/p99 windows. Keep a minimum viable path for critical operations and verify recovery after load drops.
