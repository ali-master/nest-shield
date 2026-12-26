# Reliable delivery and persistence

Critical priority.

## Persistent Usage Ledger

Open a file-backed `DatabaseSync` from node:sqlite, create `const journal = new UsageJournal(db)` and pass it as the second argument of QuotaLedger. Supply a tenant (or organization) and user on every charge. Read total(tenant, account?) or append a server-owned {id, tenant, account, units, at} with a unique ID, positive integer units and epoch milliseconds. Duplicate IDs fail.

The application owns the synchronous connection, backup, access control, busy timeout, retention and shutdown. Use a dedicated worker for heavy writes. The local quota counter commits before metering and does not roll back on disk errors. For billing use the explicit transactional outbox operation below and reconcile uncertain results.

## Transactional Outbox

Use `new UsageOutbox(db).append(entry)` instead of appending to the journal separately. A single immediate SQLite transaction writes shield_usage and shield_outbox. Only the five documented fields enter the payload. Pass a stable event ID. The timestamp sets the earliest delivery time. Schedule an independent delivery worker on the same database. The transaction covers these two records, not external operations or the in-memory admission ledger.

## Reliable Webhook Delivery

After creating UsageOutbox, run `await worker.deliverOne()` periodically using `new DeliveryWorker(db, trustedHttpsEndpoint)`. One call atomically claims one due row. Results are idle, sent, pending, dead or lost (lease changed). Defaults are a three-second timeout, five attempts and one-second exponential backoff capped at one hour. No redirects. Loopback HTTP is allowed for development.

Use a separate database per destination. Delivery is at least once. A crash after sending can repeat an event. Deduplicate using its payload ID. The URL-encoded X-Event-ID is a convenience header. Treat the signed body as authoritative. Control worker parallelism and watch for dead or expired claims.

## Signed Outbound Webhooks

Create `const signer = new WebhookKeys("current", {current, previous})` with independent random keys of at least 32 bytes. Pass `{headers: signer.headers}` to DeliveryWorker. It signs key ID, millisecond timestamp and raw UTF-8 body separated by dots using HMAC-SHA256. Senders sign with the active key. Receivers verify the lowercase x-shield-key, x-shield-time and x-shield-signature headers with `signer.verify(rawBody, headers)` before parsing. Remove retired keys after the overlap period. The default skew is five minutes. Deduplicate authenticated event IDs to reject repeats.

## Dead Letter Queue

Use `new DeadLetters(db).list(50)` to inspect exhausted event IDs, attempts and next scheduled timestamps without exposing payloads. Up to 1,000 records are returned. After correcting the destination, call requeue(id) to reset attempts and dispatch the same event on the next worker tick. A false result means it was no longer dead. Authorize and audit replays in your operator UI.

## Event Deduplication

Call `inbox.accept(verifiedSource, event.id, db => { /* synchronous SQL */ })` on an EventInbox created with your database. The unique source and ID marker commits with the callback's writes on that connection. A duplicate returns false and a failure rolls back both. Keep callbacks synchronous, without nested transactions or remote effects. Retain markers for the full replay horizon.

## Usage Reconciliation

Create `new UsageReconciliation(db)` alongside UsageJournal. Compare difference(eventId, settledUnits) with zero. After review call correct(statementReference, eventId, settledUnits). The return value is the signed adjustment. Repeating the same reference is a no-op and conflicting data fails. Preserve raw totals for audit. For adjusted reports add the sum of shield_adjustments.delta per event to the original units. Apply statements in chronological order.

## State Snapshot & Restore

Replace a local QuotaLedger with RestorableLedger. Serialize ledger.snapshot() into trusted protected storage and call restore(parsed) while admissions are paused. Version 1 replaces local quota counters after validation and discards expired entries. Keys contain identifiers. Restrict access, retain only recent snapshots and keep clocks synchronized. Restore before serving traffic. This snapshot excludes in-flight operations, leases, credentials and database-backed delivery state. Back up SQLite separately.
