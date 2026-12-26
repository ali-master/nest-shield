# Reliable delivery and persistence

Critical priority.

## Persistent Usage Ledger

Open a file-backed `DatabaseSync` from node:sqlite, create `const journal = new UsageJournal(db)` and pass it as the second argument of QuotaLedger. Supply a tenant (or organization) and user on every charge. Read total(tenant, account?) or append a server-owned {id, tenant, account, units, at} with a unique ID, positive integer units and epoch milliseconds. Duplicate IDs fail.

The application owns the synchronous connection, backup, access control, busy timeout, retention and shutdown. Use a dedicated worker for heavy writes. The local quota counter commits before metering and does not roll back on disk errors. For billing use the explicit transactional outbox operation below and reconcile uncertain results.
