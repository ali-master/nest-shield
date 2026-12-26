# 3.8.0 · Storage & Infrastructure

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 251. PostgreSQL State Backend

Pass an existing pg Pool to `await postgresState(pool, namespace)`. Initialization creates shield_state in the configured schema. One revisioned JSON snapshot per namespace and operation kind supports atomic quota, reservation and idempotency updates. Partition busy tenants into separate namespaces. Expiry is lazy and uses database time. Test against a disposable database with SHIELD_TEST_PG_URL.

[Executable example](../../test/engine/postgres-state.spec.ts)
