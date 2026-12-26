# Usage, settlement and disputes

## Released accounting primitives

- `hierarchicalQuotas` and `subscriptionQuotas` construct rules. Resolve the current plan in trusted application code. Restrict overage with an explicit maximum. Inspect carried and charged overage units separately. Test the first charge after rollover.
- `TenantCapacity` isolates simultaneous work. `spendCredits` handles credit consumption. Keep currency, units and plan revisions separate from the count of accepted requests.
- Attach `UsageMeter` or a persistent `UsageJournal` to a local ledger. Use an application-owned SQLite DatabaseSync connection where supported. Explicitly persist the event for a distributed debit. Redis admission and SQLite persistence do not share a transaction.
- For durable webhook delivery use `UsageOutbox.append` as the write path. Do not separately append the same usage record. Schedule `DeliveryWorker.deliverOne`, authenticate the endpoint, sign payloads with `WebhookKeys` and deduplicate by event ID at the receiver. A crash after sending can repeat a delivery. Inspect `DeadLetters` before retrying and reconcile discrepancies with `UsageReconciliation`. Test snapshot restore into an isolated ledger before replacing active counters.

## Only with matching development exports

**3.1.0** introduces `AtomicAdmission.reserveAll(limits, units, ttlMs)`. Use one backend and distinct stable keys. The lease must fit the current window. Save the private receipt, run the operation and commit the actual units once. Refund on a confirmed failure. If completion is uncertain, reconcile before retrying. Partial receipts or over-commit attempts must fail. Test expiry and duplicate settlement.

**3.5.0** separates entitlement, credits and pricing. `entitled` checks an active unexpired plan. `CreditWallet` is local and spends the earliest-expiring lot first. `spendWithin` checks account daily, account monthly and organization monthly caps in UTC. Deduplicate externally. `meterUsage` sends a stable identifier through the supplied Stripe client. Verify webhooks before `subscriptionChange` and handle out-of-order events before granting access.

For two units priced at four and additional units at one, three units cost nine with `tierPrice` and three with `volumePrice`. Validate increasing inclusive tiers and use integer minor units. Aggregate one account and currency over a half-open interval with `usageStatement`. Retain the historical included units, revision and bands for `replayCharge`. Reconcile refunds, taxes and credits separately.
