# Ownership, retries and recovery

## Choose the guarantee

| Requirement | 3.0.0 implementation | Failure to test |
| --- | --- | --- |
| Charge several quota rules | Await one `DistributedQuotaLedger.consume` call for all dimensions | A denied user leaves the organization balance unchanged |
| Limit concurrent work | `DistributedConcurrency(state, slots, ttlMs).run(resource, work)` | Stop on a lost lease signal and unwind in finally |
| Reject stale writers | `DistributedLeases.acquire` and a downstream comparison of lease fences | A paused previous owner resumes after takeover |
| Prevent duplicates | `DistributedIdempotency.execute(scope, key, fingerprint, work)` | In-flight duplicates, conflicts, failed work, retained results |
| Coordinate dependency failures | `DistributedCircuitBreaker.run` with stable dependency keys and `DistributedRetryBudget` | A healthy partition remains available |
| Consume a nonce once | `DistributedReplayGuard` | Replay across two independent clients |

Use a dedicated Redis 6.2+ primary. The root `redisTopology` helper supports host-owned topology configuration. A namespace groups keys in one cluster slot. Spread independent namespaces across tenants when appropriate. Keep atomic rules in the same slot. A timeout after a write is ambiguous. Distinguish `StorageUnavailable` from `BudgetExceeded` and choose an explicit outage policy with `admitWithStorage`. Review local fallback capacity multiplied by replicas.

## Idempotent writes

Construct `DistributedIdempotency(state, retentionMs, lockMs)`. Bind scope to tenant, authenticated principal and operation. Compare a canonical input fingerprint even when a caller reuses a key. Results must survive a JSON round trip. In 3.0.0 an exception leaves ownership until expiry. Set the work deadline shorter than the lease. Protect the external write with the same idempotency key. A cached result cannot make a database write exactly once.

## Development exports

Confirm availability from the installed declarations. A checkout can identify as 3.0.0 while containing later work.

- **3.2.0** adds `SharedBucket`, `SharedSliding`, `SharedGcra` and `chargeTogether`. Use distinct versioned rule IDs on the same state instance. `recoverHolds` reclaims expired units. Use the heartbeat argument inside long work and stop on lost ownership. `waitForDuplicate` polls matching operations, `replayHttp` limits retained headers and `coalesceAcross` suits equivalent reads. `serverClock` estimates backend time for local controls.
- **3.8.0** adds `postgresState` and `dynamoState` with revisioned snapshots per namespace and kind. Bound snapshot size. Use `valkeyState` for a native probe or install `shieldFunctions` separately before `functionState`. `negotiateState` checks operations, it cannot prove isolation under races.
- Fence writes for one partition before `migratePartition`, recover absolute expiry, verify both copies and switch readers under that fence. Preserve the source until rollback expires. `LocalQuotaBlock` trades round trips for stranded units. Allocate `allocateEscrow` once per regional owner and window. Never recreate balances on a disconnected restart.
