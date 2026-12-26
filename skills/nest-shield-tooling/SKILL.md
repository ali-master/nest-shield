---
name: nest-shield-tooling
description: "Test or migrate NestShield integrations. Use for nestshield doctor, CLI policy checks, migration from @nestjs/throttler, schematics, editor diagnostics, ESLint, replay, generated tests and performance regressions."
---

# NestShield Testing and Migration

## Establish a reproducible baseline

Locate the target application's installed binary and policy file. Use the existing package manager. In 3.0.0 `nestshield inspect` and `nestshield doctor` help inspect a policy and peer compatibility. Ensure the command comes from `@usex/nest-shield`. Avoid fetching an unrelated package with a similar binary name.

Use [Migration and verification workflow](references/tooling.md) for the selected operation. Compare observed behavior before changing code. Include the identity, effective cost, reset unit and storage scope. Keep generated files reviewable and read-only inspections separate from migrations.

Verify below-limit, exact-limit, one over and post-reset cases. Add invalid input, storage outage or cancellation when relevant. Re-run the consumer's type checks and existing tests. Report the first changed decision and explain whether it was intended.

## Check the contract

```ts
import assert from "node:assert/strict"
import { policyFixture } from "@usex/nest-shield/standalone"

const f = policyFixture({ rules: [
  { id: "read", by: ["user"], limit: 2, period: 1000 }
] }, 0)
const call = () => f.request({ user: "alice" })
assert.deepEqual([call(), call(), call()], [true, true, false])
f.advance(999)
assert.equal(call(), false)
f.advance(1)
assert.equal(call(), true)
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
