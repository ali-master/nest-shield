# Request integrity and abuse prevention

Protect consequential operations and bound untrusted inputs before applying behavioral controls.

## Idempotency protection

Use one singleton per process. All stateful controls in this guide are local to the instance. Use a single owner per key across replicas. State resets on restart. Validate the authenticated subject before every call.

```ts
import { IdempotencyStore } from "@usex/nest-shield/standalone";
const writes = new IdempotencyStore<{ id: string }>(60_000, 1000);
export function create(user: string, key: string, fingerprint: string, run: () => Promise<{ id: string }>) {
  return writes.execute(JSON.stringify([user, "create"]), key, fingerprint, run);
}
```

Derive the fingerprint server-side from all operation inputs. Equal requests share one promise. Different fingerprints for an occupied key reject. Successful structured-cloneable results are copied per caller for the TTL in milliseconds after completion. Pass a fifth predicate to skip caching a result. Failures are removed. Live keys block new entries at capacity. Bound operation time and use durable transaction constraints for irreversible writes. A restart or an error after a side effect can allow another attempt.
