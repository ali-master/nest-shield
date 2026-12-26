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

## Retry policy

Use retries only for safe reads or writes protected by an idempotency guarantee. The entire decorated method runs again with the same receiver and arguments. Put non-repeatable side effects outside it.

```ts
import { ServiceUnavailableException } from "@nestjs/common";
import { Retry, retryOperation } from "@usex/nest-shield";

class CatalogClient {
  @Retry({ attempts: 4, delayMs: 100, maxDelayMs: 350, jitter: true })
  async read(id: string) {
    const response = await fetch("https://catalog.example/" + encodeURIComponent(id));
    if (response.status === 503) throw new ServiceUnavailableException();
    if (!response.ok) throw new Error("Catalog request failed");
    return response.json();
  }
}

export function readWithSignal(signal: AbortSignal) {
  return retryOperation(
    async (attempt) => fetch("https://catalog.example", { signal }),
    { attempts: 2, shouldRetry: (error) => error instanceof TypeError },
    signal,
  );
}
```

| Option | Default | Behavior |
| --- | --- | --- |
| `attempts` | 3 | Positive safe integer including the initial call. One disables retries. |
| `backoff` | `"exponential"` | Double the delay after each retry or use `"fixed"`. |
| `delayMs` | 100 | Initial delay in whole milliseconds, zero or greater. |
| `maxDelayMs` | 30000 | Cap every delay, including the first, between 0 and 2147483647 ms. |
| `jitter` | true | Choose a random whole delay from zero through the capped delay. |
| `shouldRetry` | Transient errors | A synchronous predicate receiving the error and one-based failed attempt. Return true to retry. |

The default predicate accepts Nest HTTP exceptions with status 408, 502, 503 or 504 and errors with code `ETIMEDOUT`, `ECONNRESET` or `EAI_AGAIN`. It excludes NestShield rejections. A custom predicate replaces this selection. Abort errors and an aborted caller signal stop retries. A resolved value is a success, including an HTTP error response returned by Fetch. Translate eligible responses to exceptions yourself.

With jitter off, four attempts at 100 ms capped at 350 ms wait 100, 200 and 350 ms. Only one attempt runs at a time. Exhaustion propagates the final error unchanged. Passing a signal to `retryOperation` cancels a pending delay and prevents further attempts. Pass it to the underlying operation to stop active I/O.

## Retry budget

`attempts` bounds one operation. Share a `RetryBudget` to cap additional calls across many operations during an outage.

```ts
import { Retry, RetryBudget, retryOperation } from "@usex/nest-shield";

const catalogBudget = new RetryBudget({ maxRetries: 20, windowMs: 10_000 });

export class Catalog {
  constructor(private readonly load: (id: string) => Promise<string>) {}

  @Retry({ attempts: 3, budget: catalogBudget })
  async read(id: string) {
    return this.load(id);
  }

  async preview(id: string) {
    return retryOperation(() => this.load(id), { budget: catalogBudget });
  }
}
```

This example permits at most 20 extra attempts in any rolling ten seconds across both methods in one process. Initial calls remain eligible when the budget is empty. Use separate instances for independent dependencies. Creating a budget inside every request defeats sharing.

- `maxRetries` is a non-negative safe integer. Zero disables all extra attempts. `windowMs` is a positive safe integer in milliseconds.
- An empty budget propagates the last failure. A slot is consumed synchronously after backoff immediately before the retry. A cancelled wait consumes nothing. Every started retry counts, including a successful one.
- `budget.remaining` reports available slots. `budget.tryAcquire()` consumes a slot for a manual retry if one is available. Avoid manually charging retries already managed by NestShield.
- Entries expire individually using a monotonic clock. The budget stores at most one timestamp per permitted retry and owns no background timer.

## Timeout and cancellation

`@Timeout(milliseconds)` bounds the complete decorated call. `withTimeout(milliseconds, operation, callerSignal?)` provides the same behavior around a callback. Durations must be positive whole milliseconds up to 2147483647.

```ts
import { Bulkhead, Retry, Timeout, getShieldSignal, withTimeout } from "@usex/nest-shield";

export class SearchClient {
  @Timeout(1500)
  @Retry({ attempts: 2 })
  @Bulkhead({ maxConcurrent: 8, maxQueue: 16 })
  async search(term: string) {
    const url = "https://search.example/?q=" + encodeURIComponent(term);
    const response = await fetch(url, { signal: getShieldSignal() });
    return response.json();
  }
}

export function preview(caller: AbortSignal) {
  return withTimeout(500, async (signal) => {
    const response = await fetch("https://search.example/preview", { signal });
    return response.text();
  }, caller);
}
```

The outer decorator runs first. Here the deadline covers the queue, both attempts and the retry delay. Each attempt obtains a slot independently, allowing other callers to use it during backoff. Put the bulkhead inside the deadline so that an uncooperative dependency retains its slot until the actual work settles.

- Expiration rejects with `ShieldTimeoutException` (HTTP 504). External cancellation preserves the caller's reason. An already aborted caller starts no work.
- `getShieldSignal()` reads the current signal across asynchronous calls and returns undefined outside a protected scope. `getShieldSignal(other)` combines it with another signal. The earliest cancellation wins. Explicitly pass the result to Fetch, database drivers and other cooperating operations.
- A deadline stops waiting and requests cancellation. It cannot interrupt synchronous JavaScript, roll back writes or force an uncooperative driver to stop. HTTP disconnects require the application to pass a cancellation signal. A circuit breaker timeout is separate.
- Nest's scheduler also exports a decorator called `Timeout`. Alias the NestShield import when using both.

## Request coalescing

Authorize each caller **before** entering the coalesced method. Only the first matching call runs its method body. A follower skips that body and receives the same result or failure. Authorization inside the loader cannot protect followers.

```ts
import { RequestCoalescer } from "@usex/nest-shield";

interface Item {
  readonly id: string;
  readonly price: number;
}

const reads = new RequestCoalescer<Item>();

export function readAuthorizedItem(
  accessScope: string,
  itemId: string,
  locale: string,
  load: (signal: AbortSignal) => Promise<Item>,
  caller?: AbortSignal,
) {
  return reads.read(
    { scope: accessScope, key: JSON.stringify(["item", itemId, locale]) },
    load,
    caller,
  );
}
```

- `scope` and `key` are mandatory non-blank strings. NestShield compares them separately. Derive the scope from trusted server-side identity, tenant and permissions. Include the user identity when responses are personalized. Never use an unverified header as proof of access.
- The key must distinguish every input affecting the read, including operation, filter, locale and projection. If the access boundary or equivalence is uncertain, perform separate reads.
- The loader receives a shared signal. An individual caller can stop waiting by cancelling its own signal. The last cancellation aborts the shared signal and removes the entry. Pass the shared signal to the dependency. Capturing the first caller's personal signal in the loader can interrupt other readers.
- Completion and failure both remove the entry. A later call starts fresh. This is in-flight sharing with no cache or cross-process coordination. Results are shared by reference. Return immutable data or copy it before per-caller changes. Do not share writes, streams, raw Fetch responses, request objects or response objects.

## Combining all five protections

```ts
import { ServiceUnavailableException } from "@nestjs/common";
import {
  Bulkhead, Coalesce, Retry, RetryBudget, Timeout, getShieldSignal,
} from "@usex/nest-shield";

const budget = new RetryBudget({ maxRetries: 10, windowMs: 10_000 });

export class ProductReader {
  // The caller has already authorized this scope and product.
  @Timeout(2000)
  @Coalesce((scope: string, id: string) => ({ scope, key: id }))
  @Retry({ attempts: 3, delayMs: 50, budget })
  @Bulkhead({ maxConcurrent: 8, maxQueue: 16 })
  async read(scope: string, id: string) {
    const url = new URL("https://catalog.example/products/" + encodeURIComponent(id));
    url.searchParams.set("scope", scope);
    const response = await fetch(url, { signal: getShieldSignal() });
    if (response.status === 503) throw new ServiceUnavailableException();
    if (!response.ok) throw new Error("Cannot load product");
    return response.json();
  }
}
```

Each caller has two seconds. Concurrent reads with the same authorized scope and product join one operation. Only the leader runs the retry sequence. Each extra attempt spends one shared retry slot, and each actual call competes for a bulkhead slot. A caller that times out leaves other readers running. To cap the total lifetime of shared work as well, place another `@Timeout` immediately below `@Coalesce`.

The method decorators preserve the original method name and Nest metadata. Their order is significant. The existing `@CircuitBreaker` is an HTTP interceptor policy. To protect a service call with a circuit outside an HTTP handler, use `CircuitBreakerService.execute` around that call.

## Verification

Run `npm run test:unit` for policy tests or `npm test` for the whole suite. Run `npm run test:package` to install the packed library into independent NestJS 10, 11 and 12 applications on Express and Fastify. The consumer checks compose all five protections on an injected provider, exercise a transient failure and verify the shared retry count. Set `SHIELD_TEST_BUN=1` to repeat the runtime checks on Bun.
