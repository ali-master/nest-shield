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

## Query Fingerprinting

Group observations by `queryFingerprint(sql)`. A bounded tokenizer normalizes whitespace, comments, common quoted values, numeric literals and positional parameters, then emits only a digest. Dialect-specific strings, quoted identifiers and list length may split or merge groups. Use for diagnostics only. Never log the input or use the digest as authorization or a result cache key.

## N+1 Query Detection

Create `new RepeatedQueries(5, warn)` once. Wrap each request in `detector.run(handler)` and pass statements to `observe(sql)` from the driver query hook. Each fingerprint triggers once at threshold. Tracking stops admitting new shapes at 512 by default. Investigate repeated reads before concluding an N+1 problem.

## Transaction Budget

Create `new TransactionBudget(500, 10, 100)` inside a managed transaction. Wrap every statement in `budget.run(cost, query)` and call `budget.check()` immediately before completing the callback. Failed work consumes its reservation. Propagate exceptions for rollback. Configure server-side timeouts separately because a deadline check cannot interrupt an in-flight statement.

## Live verification

Run `bash scripts/check-databases.sh` from the repository root with Node, npm and Docker. It installs pinned drivers in a temporary directory, starts disposable PostgreSQL and MongoDB containers on loopback and checks native clients, Drizzle, managed rollback in Sequelize, and Mongoose. It does not use external databases.
