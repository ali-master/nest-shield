# 3.3.0 · Production Reliability

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 211. Last Known Good Policy

Initialize `new LastGoodPolicy(maxAgeMs)` with await refresh(load) before serving requests. Serialize refresh calls. A failed refresh returns fresh=false and the error while the prior compiled book is valid. Cold start and stale reads fail closed. Restart requires another successful refresh.

[Executable example](../../test/engine/last-good.spec.ts)

## 212. Policy Watch & Push Updates

Pass a dedicated PolicyChannel, a Pub/Sub subscription function returning an unsubscribe callback, a synchronous installer and an error handler to watchPolicy. Publish a notification after channel.publish succeeds. Notifications only trigger authoritative reads. Periodic reconciliation catches missed messages. Invoke the returned stop function at shutdown.

[Executable example](../../test/engine/policy-watch.spec.ts)

## 213. Distributed Rollout Acknowledgement

Call ack(generation, replica, ttlMs) only after installation. Poll missing(generation, expectedReplicas) on the controller. Renew acknowledgements for long deployments. Generations distinguish separate rollouts of the same version. Use trusted replica IDs.

[Executable example](../../test/engine/rollout-acks.spec.ts)
