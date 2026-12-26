# 3.5.0 · Enterprise Quota & Billing

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Reconcile a usage charge

```js
import { tierPrice, replayCharge, usageStatement } from "@usex/nest-shield"

const bands = [{ through: 10, price: 4 }, { through: 100, price: 2 }]
const cost = tierPrice(15, bands)
const statement = usageStatement([{ operation: "export", at: 5, units: 15, cost }], 0, 10)
const line = statement.get("export")
const replay = replayCharge(
  { revision: "v1", mode: "tiered", bands, included: 0 },
  line.units, line.cost
)
if (replay.difference !== 0) throw new Error("Unexpected discrepancy")
```

## 227. Entitlement Engine

Call entitled(planMap, subscription, feature) with verified subscription state and an exclusive expiry in epoch milliseconds. Unlisted features, expired plans and inactive subscriptions have no grant. Evaluate before reserving quota.

[Executable example](../../test/engine/entitlements.spec.ts)

## 228. Tiered Usage Pricing

Pass cumulative integer through limits and prices in one minor currency unit to tierPrice. For two units at 4 and the next at 1, three units cost 9. Caps are inclusive and increasing. Unpriced usage, fractions and unsafe totals fail.

[Executable example](../../test/engine/tier-price.spec.ts)

## 229. Volume-Based Pricing

Call volumePrice(totalUnits, bands) once per billing period and currency. All units use the rate for the last occupied band. At a threshold crossing the total can decrease. Zero usage costs zero.

[Executable example](../../test/engine/volume-price.spec.ts)

## 230. Prepaid Credit Wallet

Use one in-process CreditWallet per account and currency. Call topUp(units, expiryMs), draw(units) or keep the function returned by reserve(units). Call it exactly once with true to commit or false to refund unexpired lots. Earliest expiry is consumed first. Persist financial records in your own ledger.

[Executable example](../../test/engine/credit-wallet.spec.ts)

## 231. Spending Caps

Call spendWithin(state, org, account, cost, caps) once per charge. It atomically increments account daily, account monthly and organization monthly totals, in that order. UTC boundaries use backend time. Deduplicate charge events before calling.

[Executable example](../../test/engine/spending-caps.spec.ts)

## 232. Stripe Billing Integration

Pass your Stripe SDK client and stable usage identifier to meterUsage with a configured [meter event](https://docs.stripe.com/api/billing/meter-event/create) name. Feed only verified [subscription events](https://docs.stripe.com/billing/subscriptions/webhooks) with unexpanded customer IDs to subscriptionChange. Ignore undefined results, deduplicate event IDs and reconcile ordering with Stripe before granting access.

[Executable example](../../test/engine/stripe-meter.spec.ts)

## 233. Usage Statement Generation

Call usageStatement(lines, fromMs, toMs) with one account and currency at a time. The interval includes its start and excludes its end. Each Map entry totals units and previously computed line costs by operation. Supply deduplicated lines.

[Executable example](../../test/engine/statements.spec.ts)

## 234. Billing Dispute Replay

Archive the historical price bands, mode, included units and policy revision with each statement. Call replayCharge(snapshot, units, billed) for that period. Positive difference means billed above the recomputed usage charge. Taxes, credits and refunds must be reconciled separately.

[Executable example](../../test/engine/dispute.spec.ts)
