# Traffic shaping and admission

Reserve capacity fairly before tuning budgets, byte limits and routing policies.

## Concurrency limiting

These controls are exported by both the root and `@usex/nest-shield/standalone`. Share instances across requests. Limits apply within one process.

```ts
import { ConcurrencyLimit } from "@usex/nest-shield/standalone";
const pool = new ConcurrencyLimit(32, 4);
export const read = <T>(userId: string, operation: () => Promise<T>) => pool.run(userId, operation);
```

At most 32 operations can run together and at most four per authenticated identity. To protect a service, share a key across callers. Excess work throws `BudgetExceeded` immediately. For event-driven lifetimes call `acquire(key)` and invoke the returned idempotent release function on every terminal path. `running` counts all held slots.

## Fair queuing

Use `new FairQueue(8, 200, 20)` for eight slots, 200 total waiting jobs and 20 waiting jobs per client. Call `run(clientId, task, signal)`. Waiting clients rotate in round-robin order. Within a client, jobs start in submission order. A full queue rejects immediately. Cancellation removes a waiter. A running task must observe its own signal and retains capacity until settlement.

## Backpressure management

Call `await consumeWithBackpressure(source, 8, handle, signal)` for a pull-based async iterable. At most eight handlers run. The next read waits for a slot. The first observed worker error stops processing and closes the iterator. Remaining handlers drain before rejection. Pass the same optional signal to the source and workers so outstanding reads and writes can be cancelled. Completion order may differ from input order.

## Burst control

Use `new BurstLimit({ limit: 50, windowMs: 1000 }, { limit: 10, windowMs: 60_000 })`. Each `consume(key, points)` spends regular points first, then the separate reserve. The reserve window starts on the first overflow and can outlive several regular windows. An unaffordable charge consumes neither balance. Returned fields distinguish regular, excess and remaining allowances.

## Dynamic rate limiting

Use `new CapacityRate(10, 100, 0.25)`. Call `rate.observe(pool.running, pool.limit)` at a fixed sampling interval. Before the first sample, the minimum applies. The exponentially smoothed fraction of free capacity linearly scales the point budget from minimum to maximum. Saturation clamps spare capacity to zero. Use `rate.apply(rule)` with the shared ledger. Only the limit changes, so consumed units remain charged. Choose a meaningful capacity metric and refresh it regularly.

## Scheduled policies

Build `const select = schedulePolicy(base, [{ days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00", policy: peak }])`. Use `select().rules` in the guard, or supply a Date to test. Times are UTC, Sunday is 0, the start is inclusive and the end exclusive. Overnight ranges belong to the starting weekday. The first matching document wins. A fallback is mandatory. Changing selection does not clear ledger counters.

## Bandwidth limiting

For Node streams create `new BandwidthLimit(uploadWindow, downloadWindow)` with separate `{ limit, windowMs }` byte budgets. Insert a fresh `limits.meter(userId, "upload")` or `limits.meter(userId, "download")` into `pipeline(source, meter, destination)`. Parallel streams with the same identity share each direction. The transform stops before forwarding an unaffordable chunk. Earlier bytes remain charged. Choose before or after compression according to which bytes you intend to count. Handle pipeline failure even when response headers have been sent.

## Geo-based policies

Create `const select = geoPolicy(base, [{ match: { country: "DE", region: "BE", asn: 64512 }, policy: local }])`. Supply `select(trustedLookupResult).rules` to admission. The host resolves the IP through a trusted provider. Never use public client headers directly. The first rule matching every supplied condition wins. Country codes use two letters, region codes are case-insensitive, and ASNs are positive 32-bit integers. Missing evidence cannot satisfy a condition. An empty lookup selects the validated fallback.
