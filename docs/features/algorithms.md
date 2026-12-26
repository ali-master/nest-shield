# Advanced rate limiting

Critical priority.

## Token Bucket

Create `const api = new TokenBucket(100, 10, 1000)` and call `api.consume(user, 3)` before work. Each key starts with 100 tokens. Ten tokens refill continuously per second up to capacity. The result is the whole-token balance. A request larger than the bucket can never fit.

These synchronous algorithms use process-local state. Keep one instance per policy. Keys must be nonempty and costs positive safe integers. Denials throw BudgetExceeded and leave balances unchanged. The optional last constructor parameter bounds active keys (default 10,000). Expired keys are reclaimed before refusing new ones.

## Sliding Window Log

For strict rolling limits use `new SlidingWindowLog(100, 60000)`. Each consume counts accepted units in the interval (now − 60 seconds, now]. retryAfterMs covers enough expired entries for the proposed cost when it can fit. Memory and evaluation time scale with accepted requests in the active window. Prefer a counter when the limit is large and approximation is acceptable.

## Sliding Window Counter

Use `new SlidingWindowCounter(1000, 60000)` to retain two epoch-aligned buckets per key. A consume adds the current window to the overlapping fraction of the previous window and returns whole remaining units. The estimate assumes uniform traffic in the prior window and may overcount or undercount clustered requests.

## Leaky Bucket

Use `const out = new LeakyBucket(50, 100)` and `await out.run(send, signal)` to start at most one operation every 50 ms, with 100 pending entries. Each bucket owns one FIFO queue. The first call can start immediately. Cancellation before dispatch skips work. Started requests can overlap. Use a concurrency limit inside send to cap active calls.

## GCRA Algorithm

Call `new Gcra(100, 3).consume(key, units)` on a shared instance. The first argument is the spacing in milliseconds per unit. The second is the maximum initial burst, default 1. One theoretical arrival time per key tracks accepted traffic. A refusal includes the earliest retry delay unless the proposed charge can never fit.

## Composite Rate Limiting

Combine distinct instances with `new CompositeRateLimit(new TokenBucket(10, 1, 100), new SlidingWindowLog(100, 60000))`. The same key and cost reach each rule at a single timestamp. If any check fails, no balances are charged. On success consume returns the remaining units in rule order. Use synchronous buckets, Gcra or rolling algorithms. LeakyBucket queues work separately.

## Response-Based Charging

Use `new ResponseCharger(r => r.status >= 500 ? 0 : Math.ceil(r.bytes / 1024), (key, units) => budget.consume(key, units))`. At response completion await `record(key, {status, bytes, durationMs})` once with server measurements. Return zero for exempt responses. The post callback may be asynchronous. Handle errors in the completion listener and record rejected charges for reconciliation. Post-response accounting cannot revoke an already sent response. Reserve an upper bound before expensive work when strict admission is needed.

## Quota Borrowing

Initialize `new QuotaBorrowing({a:{limit:100,lend:20,borrow:0}, b:{limit:50,lend:0,borrow:10}}, 60000)`. Call consume with a trusted tenant ID and units. A tenant can spend its own allowance plus at most its borrowing cap. Every donor retains at least limit minus lend. Accepted loans reduce remaining shared capacity until the common window resets. The returned borrowed value is cumulative. This process-local allocator uses fixed tenant membership.
