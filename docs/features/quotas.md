
# Tenant quotas and metering

## Multi-dimensional limits

```ts
import { QuotaLedger, QuotaGuard } from "@usex/nest-shield";
const ledger = new QuotaLedger();
export const guard = new QuotaGuard(ledger, ctx => {
  const request = ctx.switchToHttp().getRequest();
  return {
    subject: { ip: request.ip, user: request.user.id, tenant: request.user.tenantId, apiKey: request.user.keyId },
    rules: [
      { id: "ip", by: ["ip"], limit: 100, period: 60_000 },
      { id: "user", by: ["tenant", "user"], limit: 25, period: 60_000 },
      { id: "tenant", by: ["tenant"], limit: 500, period: 60_000 },
      { id: "key", by: ["apiKey"], limit: 50, period: 60_000 },
    ],
  };
});
```

Attach with `@UseGuards(guard)` after authentication. Configure trusted proxies before using the client IP. Use verified IDs, including a key ID instead of a credential. Missing dimensions throw. The guard maps quota denial to HTTP 429. Use `ledger.consume(subject, rules, units)` directly in services to receive usage rows or catch `BudgetExceeded`. Units default to one. Limits, costs and fixed periods in milliseconds are positive safe integers.

All rules are checked before any charge. A rule groups by its ordered dimensions. Distinct rules impose simultaneous constraints. Reuse the ledger and stable rule IDs across handlers sharing a budget. A changed period or dimension list starts another counter. Fixed windows start at the first successful reservation. State lives in one process. Route shared quotas to one owner and account for restarts. This ledger does not use HTTP storage adapters. Default capacity is 10,000 counters. At capacity, expired keys are reclaimed before refusing new ones.

## Hierarchical quotas

`hierarchicalQuotas("reports", 60_000, { organization: 500, team: 100, user: 10 })` returns three rules for the same ledger. Supply `{ organization, team, user }` in the subject. User IDs are local to teams and team IDs are local to organizations. Add a separate user rule if usage must follow someone across teams. The helper uses rule IDs such as `reports.team`.

## Subscription plans

Use `subscriptionQuotas({ free: freeRules, pro: proRules }, account.plan)` as the guard's rules. Read the current plan from your verified account record on every request. Unknown and empty plans fail closed. Keep rule IDs, dimensions and periods identical when upgrading or downgrading to retain consumed units. A downgrade below current usage blocks further charges until reset.

## Usage metering

Create `const meter = new UsageMeter(1000)` and pass it to `new QuotaLedger(10_000, meter)`. Read `meter.snapshot({ tenant: "acme", user: "42" })` for chronological copies. Each successful reservation records one timestamp in Unix milliseconds, the units, quota rows and supplied organization, team, tenant, user and public API key IDs. Other request properties and IP addresses are excluded. Filter values match exactly. Restrict access to these records.

This measures admitted work, including downstream failures. Sum the record units once per reservation. Quota rows are cumulative per rule. Old records fall off at capacity. Export to durable storage separately if you need billing history.

## Operation credits

`spendCredits(ledger, subject, rules, { read: 1, export: 5 }, "export", 2)` reserves ten credits against every supplied pool and returns quota rows with remaining balances. Omit the quantity for one operation. Use trusted price tables and stable operation names. The meter records the operation and total charge. Unknown operations, non-positive values, overflow and insufficient credits reject the whole reservation. Credits replenish at each rule's reset boundary.


## Calendar periods

Set a quota rule's `period` to `"daily"`, `"weekly"` or `"monthly"` instead of milliseconds. Reset times use UTC midnight, Monday for weeks and the first day for months. A request at the exact boundary belongs to the new period. `resetAt` is an absolute Unix timestamp in milliseconds. There is no background reset job.


## Rollover

Set `rollover: 20` to carry up to 20 unused base units into the next period. Omit to disable. The smaller of the old and new caps applies. The returned `limit` includes `carried`. Reservations spend the base allocation first. Carried credits never roll twice. A missed full period forfeits the balance. Fixed windows with eligible carry stay aligned to the original boundary. The ledger keeps eligible counters until the carry expires, even under capacity pressure.


## Overage policies

The default and `overage: { mode: "deny" }` reject excess consumption. To accept a bounded amount beyond the included balance, set `overage: { mode: "allow", maxUnits: 50 }`. The ceiling includes carried units plus the extra allowance. `overage` on a usage row is cumulative. `chargedOverage` covers only this reservation. The credit balance stops at zero. No payment is collected. Rejecting a reservation above the ceiling leaves all counters unchanged.


## Usage webhooks

```ts
import { UsageWebhook, UsageMeter, QuotaLedger } from "@usex/nest-shield";
const notifications = new UsageWebhook("https://billing.example.org/usage", { tenant: [400, 500] });
export const quotas = new QuotaLedger(10_000, new UsageMeter(1000, notifications));
```

Thresholds are absolute units keyed by rule ID. A successful charge across multiple levels sends one JSON POST per newly reached level. The body contains `at`, `threshold`, the `quota` row, and supplied organization, team, tenant and user IDs under `subject`. Delivery is unordered, asynchronous and best effort. A failure never reverses admission. No redirects or retries. Use only a trusted server-configured HTTPS endpoint (loopback HTTP at 127.0.0.1 is allowed for local tests). Protect the destination on your network. This sender does not sign events.

Timeout and in-flight capacity default to 3000 ms and 100 requests, configurable via the third and fourth arguments. Monitor `notifications.failures` for network errors, unsuccessful responses and dropped events. Await `notifications.flush()` during graceful shutdown after stopping new traffic.

## Tenant isolation

```ts
import { TenantCapacity } from "@usex/nest-shield";
const capacity = new TenantCapacity({
  acme: { maxConcurrent: 3, maxKeys: 2000, maxQueue: 5 },
  demo: { maxConcurrent: 1, maxKeys: 100 },
});
export function dispatch<T>(tenant: string, user: string, run: () => Promise<T>) {
  return capacity.execute(tenant, async ledger => {
    ledger.consume({ tenant, user }, [{ id: "reads", by: ["user"], limit: 50, period: 60_000 }]);
    return run();
  });
}
```

Each configured tenant owns a [bulkhead](./resilience.md) and a separate quota ledger. Unlisted tenants fail closed. Derive the tenant from authenticated context. Size the sum of reservations to fit the underlying service. There is no borrowing between tenants. The optional second constructor argument is a shared usage meter. Pass an AbortSignal as the third argument of `execute` to cancel queued work. Running work holds its slot until settlement. This reserves application slots and counters, not database, CPU or network capacity.
