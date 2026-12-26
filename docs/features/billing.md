# 3.5.0 · Enterprise Quota & Billing

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 227. Entitlement Engine

Call entitled(planMap, subscription, feature) with verified subscription state and an exclusive expiry in epoch milliseconds. Unlisted features, expired plans and inactive subscriptions have no grant. Evaluate before reserving quota.

[Executable example](../../test/engine/entitlements.spec.ts)
