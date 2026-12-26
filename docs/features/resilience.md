# Protecting asynchronous dependencies

NestShield 1.2.0 adds opt-in protection for Promise-returning methods. Apply these decorators to a Nest provider or use the underlying operations directly. They work in jobs and plain TypeScript as well as HTTP applications. They require no global interceptor. Existing HTTP protections, route bypass flags and circuit breakers keep their own lifecycle. A handler that returns an Observable or opens a stream needs a different lifecycle.

Decorators use TypeScript's legacy `experimentalDecorators` mode. Each decorated method gets its own state per provider instance. Use singleton providers for process-wide capacity or pass an explicit shared policy. No state is synchronized across replicas. A deployment with three replicas and a per-process limit of four can run twelve calls at once.

## Bulkhead isolation

Reserve a bounded number of slots for an upstream dependency. When all slots are busy, additional calls wait in first-in, first-out order. A full queue rejects immediately with `OverloadException` (HTTP 503 in Nest). Other dependencies continue to run.

```ts
import { Bulkhead, BulkheadPolicy } from "@usex/nest-shield";

const inventory = new BulkheadPolicy({ maxConcurrent: 4, maxQueue: 8 });

export class InventoryClient {
  @Bulkhead(inventory)
  async read(id: string) {
    return fetch("https://inventory.example/items/" + encodeURIComponent(id));
  }

  @Bulkhead({ maxConcurrent: 1 })
  async exportAll() {
    return fetch("https://inventory.example/export");
  }
}
```

- `maxConcurrent` must be a positive safe integer. `maxQueue` must be a non-negative safe integer and defaults to zero. Invalid settings throw `ConfigurationException`.
- Pass the same `BulkheadPolicy` to several methods or call `await inventory.execute(() => loadItem(), signal)` to share one pool. Plain decorator options create independent pools.
- A slot is held until the returned promise settles, including failures. Include response parsing inside the protected method if it must count toward capacity. Returning a Fetch response releases the slot when headers arrive.
- The optional signal removes a waiting call on cancellation. Running work must cooperate with cancellation. There is no implicit queue deadline. Use a deadline for dependencies that can hang.
