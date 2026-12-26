
# Quota policy management

## Versions and rollback

```ts
import { PolicyBook, QuotaGuard, QuotaLedger } from "@usex/nest-shield";
export const book = new PolicyBook({
  rules: [{ id: "requests", by: ["tenant", "user"], period: 60_000, limit: 50 }],
});
const ledger = new QuotaLedger();
export const guard = new QuotaGuard(ledger, ctx => ({
  subject: ctx.switchToHttp().getRequest().user.quotaSubject,
  rules: book.current.policy.rules,
}));
```

Use a singleton book and attach the guard after authentication. Policies use [quota rules](./quotas.md). Each document contains 1–256 rules. IDs are unique, 1–128 characters using letters, digits, dot, underscore and hyphen. The validator rejects unknown properties, duplicate dimensions, unsafe totals and invalid periods. `validatePolicy(input)` returns a parsed copy.

The initial version is 1. Review `book.history()`, publish with `book.publish(document, expectedVersion)` or undo with `book.restore(oldVersion, expectedVersion)`. A stale expected version rejects the edit. A restore appends a new version. Review copies never change live data. The second constructor argument controls retained revisions (default 100). State is process-local. Persist approved documents separately and coordinate writers across replicas. Changing policy does not zero the ledger or edit legacy monitoring records.


## Canary deployment

Stage a validated document with `book.stage(candidate, { percent: 5, by: "tenant", salt: "spring" })`. In the guard above supply `rules: book.resolve(subject).policy.rules` using the same verified subject. Resolution returns the source and document. A deterministic bucket from the salt, dimension and identity selects the candidate. Keep the salt and dimension stable to expand a cohort monotonically. Percent is an integer from 0 to 100. Missing identities reject resolution.

Call `book.clearCanary()` to abort or `book.publish(candidate, expectedVersion)` to promote. Every publication or restore clears the staged rollout. Canary and current rules with identical quota keys share consumption. Use distinct rule IDs for independent counters.


## Simulating a change

Run `simulatePolicies(ledger, book.current.policy, candidate, [{ subject: { user: "42" }, units: 3 }])`. Include all dimensions needed by both policies. Each row has `current` and `candidate` decisions with usage or a rejection reason. `changed` indicates an admission flip. Each policy starts from a separate fork of the live counters. Earlier simulated admissions affect later requests in that replay. The simulation uses the current wall clock and does not emit usage or webhooks. Invalid policies or subjects throw. Choose the documents explicitly to compare canaries and overrides.


## Detecting conflicts

Call `policyConflicts(document)` before activation. Each issue reports `kind` (`id` or `scope`) and zero-based `first` and `second` rule indexes. Structurally invalid input throws. The policy book rejects repeated IDs and multiple rules for the same set of dimensions and period, including reordered dimensions. Keep one governing limit per scope and period. Different periods, or a team cap alongside a user cap, may coexist.


## Inheriting policies

Supply module defaults through the singleton `QuotaGuard` resolver. Apply `@QuotaPolicy({ rules: [...] })` to a controller or method. The guard composes module, controller and then method layers. Later layers replace an entire rule with the same ID in its original position. New IDs append. Unrelated parent rules remain active. Use `composePolicy(modulePolicy, controllerPolicy, methodPolicy)` for the same behavior outside Nest. Each layer and the merged result must validate. Decorators alone do not install the guard.


## Remote configuration

Call `await refreshPolicy(book, trustedUrl, { Authorization: token }, signal)` on your own schedule. Only the book and endpoint are required. Use a fixed operator-controlled HTTPS endpoint. Loopback HTTP at 127.0.0.1 is allowed for development. Redirects are rejected. The loader accepts UTF-8 JSON up to 256 KiB and times out after five seconds.

Failures reject the promise. Keep serving the last good version, log a sanitized error and retry on your schedule. Updates that race a publication are rejected. Identical validated documents preserve the current revision. A different valid document publishes a revision and cancels a staged canary. The endpoint must enforce the desired publication order.


## Temporary overrides

`const expiresAt = book.override(emergencyPolicy, 300_000)` sets one application-wide override for five minutes. A valid replacement supersedes it. `book.clearOverride()` cancels it early. Use `book.resolve(subject)` for admission. It selects a live override first, then a canary, then the current revision. Expiry is evaluated at lookup time. Overrides do not mutate history. Publishing or restoring clears the override and canary. `book.current` always shows the permanent revision.


## Policies as code

Call `parsePolicy(source, "json")`, `parsePolicy(source, "yaml")` or `parsePolicy(source, "dsl")`. Inputs are limited to 256 KiB. Preview the returned document with `simulatePolicies` and publish only after approval. All formats use the same schema and conflict checks. No expressions are executed.

```json
{"rules":[{"id":"search","by":["tenant","user"],"limit":20,"period":60000}]}
```

```yaml
rules:
  - id: search
    by: [tenant, user]
    limit: 20
    period: 60000
```

```text
# One rule per line
limit search by tenant,user to 20 per 60000ms
```

In the DSL use a comma-separated dimension list without spaces, a positive integer amount and either milliseconds suffixed with `ms` or `daily`, `weekly`, `monthly`. Empty lines and full-line comments are ignored. Use the structured formats for overage and rollover. Use explicit YAML values without aliases, custom tags or duplicate keys.
