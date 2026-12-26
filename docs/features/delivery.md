# Reliable delivery and persistence

Critical priority.

## Persistent Usage Ledger

Open a file-backed `DatabaseSync` from node:sqlite, create `const journal = new UsageJournal(db)` and pass it as the second argument of QuotaLedger. Supply a tenant (or organization) and user on every charge. Read total(tenant, account?) or append a server-owned {id, tenant, account, units, at} with a unique ID, positive integer units and epoch milliseconds. Duplicate IDs fail.

The application owns the synchronous connection, backup, access control, busy timeout, retention and shutdown. Use a dedicated worker for heavy writes. The local quota counter commits before metering and does not roll back on disk errors. For billing use the explicit transactional outbox operation below and reconcile uncertain results.

## Transactional Outbox

Use `new UsageOutbox(db).append(entry)` instead of appending to the journal separately. A single immediate SQLite transaction writes shield_usage and shield_outbox. Only the five documented fields enter the payload. Pass a stable event ID. The timestamp sets the earliest delivery time. Schedule an independent delivery worker on the same database. The transaction covers these two records, not external operations or the in-memory admission ledger.
