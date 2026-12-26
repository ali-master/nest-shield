# 3.2.0 · Distributed Consistency

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Apply two rates atomically

Use a disposable local Redis instance and set SHIELD_TEST_REDIS_PORT.

```js
import { Redis } from "ioredis"
import { RedisState, SharedBucket, SharedGcra, chargeTogether } from "@usex/nest-shield"

const client = new Redis(Number(process.env.SHIELD_TEST_REDIS_PORT), "127.0.0.1")
try {
  const state = new RedisState(client, "example")
  const burst = new SharedBucket(state, "burst", 20, 2, 1000)
  const pacing = new SharedGcra(state, "pacing", 100, 4)
  await chargeTogether([burst, pacing], "tenant-a")
} finally {
  client.disconnect()
}
```

## 201. Distributed Token Bucket

Use `new SharedBucket(state, "login-v1", 10, 2, 1000).charge(user)` to refill two tokens per second up to ten. The return value is remaining whole tokens. Use distinct versioned rule IDs for different algorithms and settings. Redis time controls refill.

[Executable example](../../test/engine/shared-bucket.spec.ts)

## 202. Distributed Sliding Window

Use `new SharedSliding(state, id, limit, windowMs, mode).charge(key)`. Exact mode retains events for the window. Approximate mode weights two buckets to bound storage and can differ near window boundaries.

[Executable example](../../test/engine/shared-sliding.spec.ts)

## 203. Distributed GCRA

Call `new SharedGcra(state,id,spacingMs,burst).charge(owner, units)` to enforce spacing without a queue. Burst defaults to one. Reads and updates use the same shared theoretical arrival time.

[Executable example](../../test/engine/shared-gcra.spec.ts)

## 204. Distributed Composite Limiter

Call `chargeTogether([bucket, gcra], key, units)` with unique IDs on one backend instance. A rejection aborts every charge. Successful calls return remaining capacity in input order and share state with individual charge calls.

[Executable example](../../test/engine/shared-composite.spec.ts)

## 205. Reservation Expiration Recovery

Expired holds are reclaimed on the next reservation. A maintenance job can call `recoverHolds(state, knownKeys)` proactively and record the released unit count. Repeated sweeps do not refund committed usage. Set TTL above the maximum expected work duration.

[Executable example](../../test/engine/recover-holds.spec.ts)

## 206. Idempotency Heartbeat

DistributedIdempotency.execute now passes an asynchronous heartbeat function to work. Await it between chunks, well before lockMs elapses. Renewal checks the owner token and fails after completion or lease loss. Stop work on loss and use an idempotent downstream operation.

[Executable example](../../test/engine/lease-heartbeat.spec.ts)

## 207. Idempotency Result Replay

Use `replayHttp(cache, subject, key, fingerprint, handler)` for JSON responses. Scope by authenticated subject and operation. The default allowlist retains content-type, location and etag. Set status and retained headers on the outgoing response before sending the body. Returned errors with a status are cached. Thrown errors are not.

[Executable example](../../test/engine/http-replay.spec.ts)

## 208. Concurrent Duplicate Waiting

Call `waitForDuplicate(cache, scope, key, fingerprint, work, timeoutMs, signal)`. Matching in-flight requests poll every 25 ms until resolved or cancelled. A conflict fails immediately. After lease expiry a waiter can acquire ownership. The wait deadline does not cancel running work.

[Executable example](../../test/engine/duplicate-wait.spec.ts)

## 209. Distributed Request Coalescing

Use `coalesceAcross(state, subject, canonicalReadKey, load)` for equivalent side-effect-free JSON reads. Include tenant, authorization and representation in the key. Winners retain results for 100 ms by default. Keep work within waitMs to avoid a second owner.

[Executable example](../../test/engine/shared-coalescing.spec.ts)

## 210. Clock Skew Compensation

Sample `await serverClock(state)` and pass its now function to local time-based controls. The estimate uses the midpoint of a backend round trip and monotonic elapsed milliseconds. Discard samples with high uncertainty and resample periodically. Shared charges already use backend time directly.

[Executable example](../../test/engine/server-clock.spec.ts)
