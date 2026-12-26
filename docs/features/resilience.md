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
