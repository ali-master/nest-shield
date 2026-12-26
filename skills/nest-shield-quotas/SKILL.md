---
name: nest-shield-quotas
description: "Implement NestShield tenant and subscription quotas, calendar limits, credits, usage metering, outbox delivery, spending caps or invoice reconciliation. Use when correctness depends on who is charged, how much and when."
---

# NestShield Quotas and Billing

## Model the charge

Choose trusted organization, tenant, team, user or operation fields. Write down the unit, period, rollover, overage allowance, retry identity and the event that makes usage billable. A nested user quota usually includes the tenant in `by`. A user ID alone can merge unrelated customers.

Use the 3.0.0 `QuotaLedger` for one owner or await `DistributedQuotaLedger` on shared state. Keep policy IDs stable for a continuing balance. Call `consume` once with the complete rule set. Numeric periods are milliseconds. Use `daily`, `weekly` or `monthly` for calendar boundaries. Inspect `resetAt` rather than adding a fixed number of days.

For entitlement decisions, durable records, refunds or pricing, read [Usage, settlement and disputes](references/quotas.md). Trace duplicates all the way to the system applying the charge.

Verify the last allowed unit, first rejected unit, two users in one tenant, another tenant and a period boundary. Compare recorded usage with settled units and test a duplicate delivery.

## Check the contract

```ts
import assert from "node:assert/strict"
import { QuotaLedger, BudgetExceeded } from "@usex/nest-shield/standalone"

const ledger = new QuotaLedger()
const charge = (user: string) => ledger.consume({ tenant: "A", user }, [
  { id: "team", by: ["tenant"], limit: 2, period: 60000 },
  { id: "member", by: ["tenant", "user"], limit: 1, period: 60000 }
])
charge("alice")
assert.throws(() => charge("alice"), BudgetExceeded)
assert.equal(charge("bob")[0]!.used, 2)
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
