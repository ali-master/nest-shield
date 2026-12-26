# 3.6.0 · Intelligent Traffic Management

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Combine capacity signals

```js
import { memoryCapacity, cpuCapacity, latencyPressure } from "@usex/nest-shield"

const memory = memoryCapacity(20, 1000, 2000, { heapUsed: 800, rss: 1200 })
const cpu = cpuCapacity(20, { user: 250000, system: 100000 }, 1000, 1)
const latency = latencyPressure([10, 25, 50, 80], 100, 200)
const optionalSlots = latency.shed ? 0 : Math.min(memory, cpu)
if (optionalSlots > 20) throw new Error("Capacity overflow")
```

## 235. Weighted Fair Queuing

Enqueue jobs with push(tenant, job, estimatedCost) and call take when a worker is free. Virtual finish times divide cost by tenant weight. Equal finishes preserve insertion order. The queue is process-local, defaults to 1000 jobs and sorts on dispatch.

[Executable example](../../test/engine/weighted-queue.spec.ts)

## 236. Priority Inversion Protection

Use PriorityQueueWithAging(ageMs) for queued work. Priorities range from 0 to 100. Every ageMs spent waiting offsets one priority level. Already running work cannot be interrupted. Reserve slots separately when critical requests need immediate service.

[Executable example](../../test/engine/priority-aging.spec.ts)

## 237. Reserved Capacity Pools

Use `new ReservedSlots(total, reserved).run(isPremium, work)`. Standard work cannot occupy reserved slots. Premium work can borrow ordinary slots. Overflow rejects immediately and completion releases the slot even when work fails.

[Executable example](../../test/engine/reserved-pool.spec.ts)

## 238. Latency-Aware Load Shedding

Call latencyPressure(samplesMs, p95Limit, p99Limit) over a recent window. Shed optional requests when shed is true. Nearest-rank percentiles use a sorted copy. Small windows amplify individual spikes.

[Executable example](../../test/engine/latency-shed.spec.ts)

## 239. Event Loop Lag Protection

Pass an enabled Node monitorEventLoopDelay histogram to loopCapacity(max, histogram, limitMs). Reset between samples. The returned concurrency ceiling falls linearly after 75% of the limit and reaches zero at saturation. Compare active work against this ceiling before admission.

[Executable example](../../test/engine/loop-pressure.spec.ts)

## 240. Memory Pressure Protection

Set separate heap and resident byte limits in memoryCapacity(max, heapLimit, rssLimit). By default the function samples process.memoryUsage(). Optionally pass a sample and an external pressure fraction. The most constrained signal determines the ceiling.

[Executable example](../../test/engine/memory-pressure.spec.ts)

## 241. CPU Pressure Protection

Use cpuCapacity(max, process.cpuUsage(previous), elapsedMs, allocatedCores) with a monotonic wall-time interval. Supply fractional container CPU quotas when applicable. It converts the process microsecond delta to utilization and returns an admission ceiling.

[Executable example](../../test/engine/cpu-pressure.spec.ts)

## 242. Predictive Pre-Throttling

Use predictiveLimit(max, samples, capacity, horizonMs) with increasing epoch millisecond samples. The ceiling scales with estimated time to saturation inside the forecast horizon. Flat or falling usage below capacity leaves the limit unchanged. Combine with measured pressure using Math.min.

[Executable example](../../test/engine/predictive-limit.spec.ts)
