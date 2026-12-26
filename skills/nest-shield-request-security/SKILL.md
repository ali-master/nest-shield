---
name: nest-shield-request-security
description: "Protect NestShield request boundaries against oversized or malformed inputs, replayed webhooks and abuse. Use for payload schemas, abuse signals, trusted proxies, nonce handling, API keys, session limits and outbound destination checks."
---

# NestShield Request Integrity

## Follow the input

Identify the first component that sees raw bytes, the component that establishes identity and the operation that has side effects. Keep protocol verification and per-user authorization separate. Inspect parser ordering before adding a Nest pipe.

1. Bound the raw stream at ingress, including compressed and multipart inputs. Keep exact bytes for sender authentication. Do not parse and reserialize a signed payload.
2. Select the matching mechanism in [Boundary decisions](references/request-security.md). Keep failed validation free of side effects. Use trusted server-side identity and bounded keys.
3. Prove a normal request succeeds and a malformed one never reaches the handler. For writes exercise duplicates, stale timestamps and a change of identity. For logging inspect the actual emitted fields.

The 3.0.0 example rejects a body by measured bytes even without Content-Length.

## Check the contract

```ts
import assert from "node:assert/strict"
import { PayloadLimit, BudgetExceeded } from "@usex/nest-shield/standalone"

const body = new PayloadLimit(12, 4)
assert.deepEqual(body.parse('{"a":1}'), { a: 1 })
async function* parts() { yield "12345678"; yield "67890" }
await assert.rejects(body.read(parts()), BudgetExceeded)
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
