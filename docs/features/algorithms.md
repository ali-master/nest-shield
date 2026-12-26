# Advanced rate limiting

Critical priority.

## Token Bucket

Create `const api = new TokenBucket(100, 10, 1000)` and call `api.consume(user, 3)` before work. Each key starts with 100 tokens. Ten tokens refill continuously per second up to capacity. The result is the whole-token balance. A request larger than the bucket can never fit.

These synchronous algorithms use process-local state. Keep one instance per policy. Keys must be nonempty and costs positive safe integers. Denials throw BudgetExceeded and leave balances unchanged. The optional last constructor parameter bounds active keys (default 10,000). Expired keys are reclaimed before refusing new ones.
