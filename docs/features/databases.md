# Database protection

High priority.

## PostgreSQL Integration

Share a ConcurrencyLimit sized below the pg Pool maximum. Use `withPgClient(limit, pool, c => c.query("SELECT 1"))`. Capacity covers checkout and all awaited work. The wrapper releases once on completion or error. Configure connection and statement timeouts on the pool. Finish or roll back transactions before returning.

## MongoDB & Mongoose Integration

Pass the supplied options through to the native driver with `mongoOperation(limit, 500, opts => col.findOne(filter, opts))` or to Mongoose via `Model.findOne(filter).setOptions(opts).exec()`. The caller deadline and server-side maxTimeMS complement each other. Drivers may ignore cancellation. Capacity stays occupied until settlement.

## Drizzle ORM Integration

Use `drizzleQuery(limit, "orders", 2, authorize, () => db.select().from(orders))` for executable Drizzle builders. The application supplies a trusted cost and a sync or async policy. Only true permits construction and execution. SQL, bindings and results stay in the application.

## Sequelize Integration

Use `guard.query(() => db.query(sql))` for single statements and `guard.transaction(db, tx => Model.create(data, {transaction:tx}))` for managed Sequelize transactions. One permit covers the full managed commit or rollback. Pass the transaction to every statement and avoid acquiring a second permit inside it.
