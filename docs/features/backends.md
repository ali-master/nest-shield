# 3.8.0 · Storage & Infrastructure

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Reserve and settle in PostgreSQL

Install pg and set SHIELD_TEST_PG_URL to a disposable database.

```js
import { Pool } from "pg"
import { postgresState, AtomicAdmission, negotiateState } from "@usex/nest-shield"

const pool = new Pool({ connectionString: process.env.SHIELD_TEST_PG_URL })
try {
  const state = await postgresState(pool, "example")
  await negotiateState(state, 2)
  const admission = new AtomicAdmission(state)
  const receipt = await admission.reserveAll([
    { key: "team", limit: 100, windowMs: 60000 },
    { key: "owner", limit: 20, windowMs: 60000 }
  ], 5, 1000)
  await admission.commit(receipt, 3)
} finally {
  await pool.end()
}
```

## 251. PostgreSQL State Backend

Pass an existing pg Pool to `await postgresState(pool, namespace)`. Initialization creates shield_state in the configured schema. One revisioned JSON snapshot per namespace and operation kind supports atomic quota, reservation and idempotency updates. Partition busy tenants into separate namespaces. Expiry is lazy and uses database time. Test against a disposable database with SHIELD_TEST_PG_URL.

[Executable example](../../test/engine/postgres-state.spec.ts)

## 252. DynamoDB State Backend

Provision a table with string partition key id. Pass `{get: p => db.getItem(p), put: p => db.putItem(p)}` from the AWS SDK DynamoDB client to dynamoState with table and namespace. Strong reads and conditional replacements retry conflicts. Keep each namespace and kind below the item size limit. Use a synchronized clock. SHIELD_TEST_DDB_URL must point to a disposable DynamoDB Local endpoint.

[Executable example](../../test/engine/dynamo-state.spec.ts)

## 253. Valkey Native Support

Call `await valkeyState(client, namespace)` with a connected ioredis-compatible client. Startup verifies server identity and runs a disposable script transaction to check permissions. The returned state uses the existing Redis wire format. Test with SHIELD_TEST_VALKEY_PORT on localhost.

[Executable example](../../test/engine/valkey-state.spec.ts)

## 254. Redis Functions Backend

Install shieldFunctions with FUNCTION LOAD on each primary during deployment. Use `functionState(client, namespace)` at runtime to call versioned functions via FCALL. No automatic fallback or installation occurs. The integration test replaces the shield_v1 library, so point SHIELD_TEST_REDIS_PORT at disposable Redis only.

[Executable example](../../test/engine/redis-functions.spec.ts)

## 255. Storage Capability Negotiation

Call negotiateState(state, requiredKeys) during bootstrap. The probe exercises a multi-key transaction with expiring writes, read-back and cleanup. Atomicity is a requirement of AtomicState, not proven by a successful probe. Fail startup if required operations are unavailable.

[Executable example](../../test/engine/capabilities.spec.ts)

## 256. Online Storage Migration

Fence writes for one partition while other partitions serve traffic. Pass explicit keys and a function recovering the absolute expiry from each stored value. migratePartition copies, verifies both sides and calls cutover under your fence. On conflict keep the old route. Source rows remain for rollback. Externally stored TTLs require an expiry inventory.

[Executable example](../../test/engine/online-migration.spec.ts)

## 257. Local Quota Allocation

Create a long-lived LocalQuotaBlock(state, key, total, blockSize, windowMs) per replica and rule. Each consume spends one locally reserved unit. Concurrent refills are shared. Lost replicas strand unused units until expiry. Use consistent settings and select small blocks for fairness.

[Executable example](../../test/engine/local-block.spec.ts)

## 258. Regional Escrow Quotas

Call allocateEscrow(state, budget, region, total, units, windowMs) once per region and window. A single regional owner can call the returned debit function offline until its balance or conservative local deadline expires. Never clone the allocation. Restart strands the remaining balance.

[Executable example](../../test/engine/regional-escrow.spec.ts)
