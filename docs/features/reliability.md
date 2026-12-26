# 3.3.0 · Production Reliability

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Deploy with a health gate

```js
import { progressiveRollout, LastGoodPolicy } from "@usex/nest-shield"

const book = new LastGoodPolicy(60000)
await book.refresh(async () => ({
  rules: [{ id: "read", by: ["user"], limit: 20, period: 1000 }]
}))
let percent = 0
const install = async next => { percent = next }
const healthy = async next => percent === next && !!book.resolve().policy
await progressiveRollout([5, 25, 100], install, healthy)
```

## 211. Last Known Good Policy

Initialize `new LastGoodPolicy(maxAgeMs)` with await refresh(load) before serving requests. Serialize refresh calls. A failed refresh returns fresh=false and the error while the prior compiled book is valid. Cold start and stale reads fail closed. Restart requires another successful refresh.

[Executable example](../../test/engine/last-good.spec.ts)

## 212. Policy Watch & Push Updates

Pass a dedicated PolicyChannel, a Pub/Sub subscription function returning an unsubscribe callback, a synchronous installer and an error handler to watchPolicy. Publish a notification after channel.publish succeeds. Notifications only trigger authoritative reads. Periodic reconciliation catches missed messages. Invoke the returned stop function at shutdown.

[Executable example](../../test/engine/policy-watch.spec.ts)

## 213. Distributed Rollout Acknowledgement

Call ack(generation, replica, ttlMs) only after installation. Poll missing(generation, expectedReplicas) on the controller. Renew acknowledgements for long deployments. Generations distinguish separate rollouts of the same version. Use trusted replica IDs.

[Executable example](../../test/engine/rollout-acks.spec.ts)

## 214. Progressive Policy Rollout

Use `progressiveRollout([5,25,100], apply, healthy)`. Apply sets the absolute traffic share. Healthy should await a sampling window and verify acknowledgements. A failure restores the last healthy percentage, initially zero. Handle rollback failures in the deployment controller.

[Executable example](../../test/engine/progressive.spec.ts)

## 215. Emergency Kill Switch

Use suspend(policyId, reason, ttlMs) on an authorized administrative path. Before evaluating that rule, read status(policyId) and select the fallback policy when a record exists. Resume deletes the suspension early. Archive reasons externally for long-term auditing.

[Executable example](../../test/engine/kill-switch.spec.ts)

## 216. Retry Budget Propagation

Initialize RetryAllowance(localMax, incomingHeader) from trusted service traffic. Call take before each retry. Forward delegate(count) as X-Shield-Retries to transfer a bounded share to a child. Sending header() to every parallel child would duplicate the budget.

[Executable example](../../test/engine/retry-header.spec.ts)

## 217. Circuit Breaker Partitioning

Use `partitionedRun(breaker, {operation, tenant, region}, work)` with trusted low-cardinality dimensions. Omitting tenant shares failure history across tenants in the selected region. Each partition has independent half-open probes.

[Executable example](../../test/engine/breaker-partition.spec.ts)

## 218. Adaptive Queue Timeout

Call queueTimeout(maxMs, remainingMs, serviceMs, slots, ahead) before enqueueing. Supply a conservative service-time estimate and worker capacity. Zero means reject immediately. Otherwise arm a queue timer for the returned milliseconds and cancel it when work starts.

[Executable example](../../test/engine/queue-timeout.spec.ts)
