# Distributed protection

Critical priority.

## Distributed Quota Ledger

Use a shared Redis primary (6.2 or newer) and an application-owned ioredis client. Register the following instances as singletons. All replicas must use the same namespace and policy. Connect before serving traffic and close the client on shutdown.

```ts
import { Redis } from "ioredis";
import { RedisState, DistributedQuotaLedger } from "@usex/nest-shield/standalone";

const redis = new Redis(process.env.REDIS_URL!, { autoResendUnfulfilledCommands: false });
const state = new RedisState(redis, "orders-prod");
const ledger = new DistributedQuotaLedger(state);
await ledger.consume({ tenant: "acme", user: "42" }, [
  { id: "org", by: ["tenant"], limit: 500, period: 60000 },
  { id: "user", by: ["tenant", "user"], limit: 50, period: "daily" },
], 2);
```

Pass this ledger to QuotaGuard in Nest or await consume directly. Rules use the local ledger's calendar, rollover, overage and weighted accounting. A rejection charges nothing and throws BudgetExceeded. Server time and atomic compare-and-set keep all counters in a namespace on one Redis slot. Use separate namespaces for independent workloads. Configure no eviction, persistence and client timeouts. Redis failover can lose unreplicated writes. A lost acknowledgement leaves the outcome uncertain, so avoid blind retries. Redis errors and repeated contention raise StorageUnavailable. The default local APIs remain synchronous. Set SHIELD_TEST_REDIS_PORT to run the two-client integration tests.

## Distributed Idempotency

Use `new DistributedIdempotency<Result>(state, 60000, 30000)` and await `execute(scope, key, fingerprint, work)`. Bind scope to an authenticated principal and operation. Generate the fingerprint server-side from the full command. Successful plain JSON results remain available for the first duration. Concurrent duplicates raise BudgetExceeded, and mismatched fingerprints fail.

The second duration is the ownership timeout. Choose it longer than the operation deadline. An exception leaves the reservation until timeout because a side effect may already have occurred. A late worker cannot overwrite another owner's result. Expiry or a failover can permit another execution. Use a business-level unique constraint for irreversible writes and avoid caching secrets.

## Distributed Lease Management

Use `const locks = new DistributedLeases(state, 30000)` and `const lease = await locks.acquire("reports")`. Pass lease.fence to the protected resource. It must atomically reject older tokens. Renew before expiry and stop work on a false result or storage error. Always await lease.release() in finally. Repeated or stale releases return false.

Ownership expires on the Redis clock. Each resource retains a persistent sequence record to avoid token reuse. Use bounded resource names and a durable non-evicting store. A rollback of Redis state can roll back fencing tokens. Use a consensus-backed store when that risk is unacceptable. The optional third parameter permits multiple holders with a fixed capacity per resource. Use exclusive leases for fencing writes.

## Distributed Concurrency Limiter

Create `new DistributedConcurrency(state, 16, 30000)` on every worker. Await `pool.run("search", signal => search(signal))`. The limit applies per resource across all clients in a namespace. A busy pool throws BudgetExceeded. Slots renew every third of the lease duration (30 seconds by default) and release after work settles.

Pass the signal to cancellable I/O. A failed renewal aborts the signal and fails the call. A stopped process loses its lease. Paused or non-cooperative work can outlive a slot, so keep deadlines below the lease duration for strict workloads.

## Distributed Circuit Breaker

Use `new DistributedCircuitBreaker(state, 5, 10000, 3000)` and await `breaker.run("catalog", read)`. Five consecutive failures open the circuit for ten seconds. One client gets a three-second probe window. A successful probe closes the circuit. A failed one restarts cooldown. Older completions cannot change a newer generation.

Count only eligible dependency failures by handling business results inside read. Choose a bounded set of dependency names and enforce probe timeouts in the client. A stalled probe can overlap a later one after its window expires.

## Distributed Replay Protection

Await `new DistributedReplayGuard(state, secret, 300000).verify(envelope)` before processing the original bytes. Use the existing [signed request format](abuse.md#replay-protection), an authenticated operation scope and a secret of at least 32 bytes. Keep host and Redis clocks synchronized. Invalid signatures consume no nonce. Valid nonces remain reserved until the signed timestamp plus the allowed skew, including the boundary. All replicas must share a namespace. A storage error must stop processing.

## Distributed Retry Budget

Pass `budget: new DistributedRetryBudget(state, "catalog", {maxRetries: 20, windowMs: 10000})` to retryOperation or @Retry. Each extra attempt acquires a slot after backoff. Initial calls remain free. A denied retry propagates the original error. Storage failures stop further attempts. The rolling log stores one timestamp per retry in the active window. Keep this allowance small and use a separate key per dependency.

## Distributed AI Budget

Use `new DistributedAIBudget(state, {tokens: 50000, cost: 800000}, 60000)` with a stable server-derived account ID. Before each model call await `const hold = await budget.reserve(account, estimate)` and then `await hold.settle(actual)`. A second worker may use `budget.settle(account, hold.id, actual)`. Both fields are nonnegative safe integers. Use the same monetary unit across workers.

The window starts on the first reservation. Estimates count immediately. Missing usage retains the estimate. Late or duplicate settlements return false. Actual usage above the estimate is charged even when it exceeds the ceiling and can block future calls. Enforce model output limits separately.

## Redis Cluster & Sentinel Support

Import redisTopology from the main package. Use `redisTopology({mode:"cluster",nodes:[{host,port}]})` or `redisTopology({mode:"sentinel",name:"shield",sentinels:[{host,port}]})`. Pass TLS, credentials and timeouts in the corresponding ioredis options. Await client.connect(), pass the client to RedisState, and disconnect on shutdown. Reads target primaries. Avoid automatic replay of ambiguous writes.

The namespace occupies one cluster slot to support multi-key operations. Spread unrelated namespaces across slots. Run `bash scripts/check-redis-topology.sh` from the repository root with Docker for disposable primary promotions. The test allows replication to catch up before controlled failover. Abrupt primary loss may roll back recent changes.

## Storage Failure Policies

Wrap admission only, for example `await admitWithStorage({mode:"closed"}, key, () => ledger.consume(subject, rules))`. The primary result includes source and value. Only StorageUnavailable triggers fallback. Quota denials and application errors propagate. Map a closed outage to 503.

For optional reads select open or emergency with a singleton WindowBudget. Record the returned source for monitoring. Supply the fourth units argument for weighted emergency charges. Emergency capacity is per process, so size it for the maximum replica count. Never bypass identity, replay, payment or locking checks.
