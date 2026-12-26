# Advanced rate limiting

Critical priority.

## Token Bucket

Create `const api = new TokenBucket(100, 10, 1000)` and call `api.consume(user, 3)` before work. Each key starts with 100 tokens. Ten tokens refill continuously per second up to capacity. The result is the whole-token balance. A request larger than the bucket can never fit.

These synchronous algorithms use process-local state. Keep one instance per policy. Keys must be nonempty and costs positive safe integers. Denials throw BudgetExceeded and leave balances unchanged. The optional last constructor parameter bounds active keys (default 10,000). Expired keys are reclaimed before refusing new ones.

## Sliding Window Log

For strict rolling limits use `new SlidingWindowLog(100, 60000)`. Each consume counts accepted units in the interval (now − 60 seconds, now]. retryAfterMs covers enough expired entries for the proposed cost when it can fit. Memory and evaluation time scale with accepted requests in the active window. Prefer a counter when the limit is large and approximation is acceptable.

## Sliding Window Counter

Use `new SlidingWindowCounter(1000, 60000)` to retain two epoch-aligned buckets per key. A consume adds the current window to the overlapping fraction of the previous window and returns whole remaining units. The estimate assumes uniform traffic in the prior window and may overcount or undercount clustered requests.
