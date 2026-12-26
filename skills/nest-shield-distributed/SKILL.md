---
name: nest-shield-distributed
description: "Coordinate NestShield state across replicas. Use for RedisState, concurrent duplicate requests, distributed quota or circuit state, leases, replay, state backend selection, recovery and migration."
---

# NestShield Distributed State

## Define the owner

Trace the protected operation from its authenticated subject to the backend namespace. Distinguish shared HTTP counters in `ShieldModule` from explicit distributed engine objects. Register long-lived clients once. Verify the resolved package's exports before selecting a backend.

## Implement and test

1. On 3.0.0, use `RedisState` with a connected ioredis-compatible client. Pass the same service/environment namespace and rule definitions to every replica. Disable resending unfulfilled mutating commands on reconnect. Keep retries outside ambiguous side effects.
2. Select the consistency guarantee using [Ownership, retries and recovery](references/distributed.md). Keep operation IDs stable across retries. A transaction callback may execute more than once, so perform external work outside it.
3. Race two independent connections for the final unit. Require one success, one budget rejection and a successful call from a different subject. Stop a worker, exercise expiry and check behavior during storage loss. Close only clients owned by the integration.

The example constructs an explicit ledger. Invoke it with a real test connection to verify shared admission.

## Check the contract

```ts
import { RedisState, DistributedQuotaLedger } from "@usex/nest-shield/standalone"

export function chargeOrders(client: ConstructorParameters<typeof RedisState>[0]) {
  const ledger = new DistributedQuotaLedger(new RedisState(client, "orders-test"))
  return (tenant: string, user: string) => ledger.consume({ tenant, user }, [
    { id: "org", by: ["tenant"], limit: 10, period: 60000 },
    { id: "person", by: ["tenant", "user"], limit: 2, period: 60000 }
  ])
}
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
