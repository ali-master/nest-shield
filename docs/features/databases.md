# Database protection

High priority.

## PostgreSQL Integration

Share a ConcurrencyLimit sized below the pg Pool maximum. Use `withPgClient(limit, pool, c => c.query("SELECT 1"))`. Capacity covers checkout and all awaited work. The wrapper releases once on completion or error. Configure connection and statement timeouts on the pool. Finish or roll back transactions before returning.
