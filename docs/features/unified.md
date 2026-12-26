# 3.1.0 · Unified Protection Engine

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Apply two checks before work

```js
import { compileProtection, UnifiedRuntime, QuotaLedger, protectWork } from "@usex/nest-shield"

const book = compileProtection({
  rules: [{ id: "exports", by: ["tenant"], limit: 5, period: 60000 }]
})
const runtime = new UnifiedRuntime(book, new QuotaLedger())
const stages = [
  async (subject, next) => {
    if (!subject.tenant) throw new Error("Missing tenant")
    return next()
  },
  async (subject, next) => {
    await runtime.admit(subject)
    return next()
  }
]
await protectWork({ tenant: "acme" }, stages, async () => "ready")
```

## 191. Unified Policy Runtime

Use `await new UnifiedRuntime(book, ledger).admit({ user }, units)` before work. Supply a QuotaLedger for one process or DistributedQuotaLedger for a shared namespace. The returned source identifies canary or override selection. Propagate storage failures separately from BudgetExceeded. Existing synchronous PolicyRuntime callers can migrate one route at a time.

[Executable example](../../test/engine/unified-runtime.spec.ts)

## 192. Protection Pipeline

Run `protectWork(ctx, [breaker, rate, quota], work)` with asynchronous stages. Each stage must return the result of next() or throw. Acquire before next and release in finally. Put cheap checks first. Earlier irreversible charges survive rejection by a later stage, so group dependent debits in one atomic reservation.

[Executable example](../../test/engine/protection-pipeline.spec.ts)

## 194. Quota Reservation

Create `new Reservations(state)` over RedisState and call `reserve({key,limit,windowMs}, units, ttlMs)`. Use a stable key per tenant, rule and window configuration. Units count immediately and the lease must fit inside the current window. Keep the opaque receipt private until settlement.

[Executable example](../../test/engine/reservation.spec.ts)

## 195. Commit & Refund

Use SettledReservations for single-use receipts. Call `commit(receipt, actualUnits)` on success or `refund(receipt)` on failure before expiry. Committing zero refunds everything. Charges above the hold fail without changing balances. Treat lost responses as uncertain, never blindly re-run the work.

[Executable example](../../test/engine/settlement.spec.ts)

## 193. Atomic Admission Control

Call `new AtomicAdmission(state).reserveAll([user, organization], units, ttlMs)` for up to 512 distinct counters in one namespace. Both reservation and settlement use one compare-and-set per attempt. A failed limit leaves all rows unchanged. Separate backends and arbitrary pipeline side effects cannot participate.

[Executable example](../../test/engine/atomic-admission.spec.ts)

## 196. Unified Decision Context

Wrap the request in middleware with `decisionScope.run({id, checks: []}, next)`. Guards, interceptors and services can append decisions with getStore()?.checks.push. The scope ends with the asynchronous chain. Do not retain request objects or pass credentials into checks.

[Executable example](../../test/engine/decision-scope.spec.ts)

## 197. Async Policy Resolution

Pass `new AsyncPolicies(async owner => fetchPolicy(owner.tenant))` as the runtime book. The provider receives a copy. Invalid documents and provider errors reject admission before charging. Apply a deadline to remote reads.

[Executable example](../../test/engine/async-resolution.spec.ts)

## 198. Policy Compilation

Call `compileProtection(document)` once at startup. The resulting book reuses a validated frozen plan with no per-request policy selection. Ledger-level validation still applies. Compile a replacement before swapping runtime references.

[Executable example](../../test/engine/compiled-policy.spec.ts)

## 199. Protection Dependency Graph

Build the chain at bootstrap with `orderStages(entries).map(entry => entry.run)`. Each entry has a unique name, an optional after list and your stage implementation. Missing prerequisites, duplicate names and cycles fail during setup.

[Executable example](../../test/engine/stage-graph.spec.ts)

## 200. Unified Protection Decorator

Decorate async provider methods with `@Protect({timeout:5000, concurrency:{limit:20}, rateLimit:{algorithm:"token-bucket",capacity:100,refill:10}})`. Pools and buckets are per provider instance and method. For distributed concurrency inject a shared execute wrapper. For quota pass a ledger, limit, ttlMs longer than the timeout and refundOnFailure. Circuit breaker and other Shield metadata require the usual Nest interceptors. A timeout does not forcibly cancel external work.

[Executable example](../../test/e2e/protect.spec.ts)
