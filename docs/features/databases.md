# Database protection

High priority.

## PostgreSQL Integration

Share a ConcurrencyLimit sized below the pg Pool maximum. Use `withPgClient(limit, pool, c => c.query("SELECT 1"))`. Capacity covers checkout and all awaited work. The wrapper releases once on completion or error. Configure connection and statement timeouts on the pool. Finish or roll back transactions before returning.

## MongoDB & Mongoose Integration

Pass the supplied options through to the native driver with `mongoOperation(limit, 500, opts => col.findOne(filter, opts))` or to Mongoose via `Model.findOne(filter).setOptions(opts).exec()`. The caller deadline and server-side maxTimeMS complement each other. Drivers may ignore cancellation. Capacity stays occupied until settlement.
