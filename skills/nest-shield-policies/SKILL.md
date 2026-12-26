---
name: nest-shield-policies
description: "Manage NestShield policy documents, inheritance, simulation, version conflicts, canaries, reviews, RBAC, emergency overrides, rollback or compliance evidence. Use for changes to who can activate a policy and how replicas receive it."
---

# NestShield Policy Management

## Trace a revision

Identify the decision point, active revision, subject dimensions, scope, source of truth and authorized actor. A validated file, a stored revision and a policy applied by a running guard represent three different states.

1. In 3.0.0 parse with `parsePolicy` or validate an object with `validatePolicy`. Review `policyConflicts`, `diffPolicy` and the effective `composePolicy` output for controller and method overrides.
2. Run equivalent traffic through isolated ledgers using `simulatePolicies` or `replayTraffic`. Include absent identities, cost changes and limits exactly at the boundary. Keep simulation away from live metering.
3. Select local or distributed deployment using [Revision ownership and rollout](references/policies.md). Require a reviewed candidate and an observable rollback condition for production changes.
4. Verify the installed revision through an actual decision on each target. Exercise stale-version rejection and rollback with the last known working document.

## Check the contract

```ts
import assert from "node:assert/strict"
import { PolicyBook, validatePolicy } from "@usex/nest-shield/standalone"

const doc = (limit: number) => validatePolicy({
  rules: [{ id: "orders", by: ["tenant"], limit, period: 60000 }]
})
const book = new PolicyBook(doc(30))
const before = book.version
book.publish(doc(25), before)
assert.throws(() => book.publish(doc(20), before))
assert.equal(book.resolve({ tenant: "A" }).policy.rules[0]!.limit, 25)
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
