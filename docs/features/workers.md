# Messaging and database capacity

Protect message handlers, workers, queries and connections with the shared admission controls.

## NestJS microservices

Attach `@UseInterceptors(new MessageProtection(pool, {limit: 100, windowMs: 1000}, RpcException))` to message handlers. Import RpcException from @nestjs/microservices and create one shared `new ConcurrencyLimit(16, 4)` for 16 active handlers overall and four per destination.

Kafka topics, NATS subjects and RabbitMQ/TCP patterns each consume one local budget unit per subscription. Identical names share a key. Invalid destinations fail with INVALID_ARGUMENT and exhausted budgets with RESOURCE_EXHAUSTED. Slots release on completion, error or unsubscribe. HTTP passes through. Configure acknowledgements, retry delays and dead lettering in the transport.

## BullMQ

Use `new Worker("invoice", processor, {connection, ...bullWorkerLimits(4, {limit: 30, windowMs: 1000})})` with BullMQ. The helper validates positive integers and produces native concurrency and limiter options. Four jobs can run per worker and the Redis queue admits up to 30 starts per second across identically configured workers.

Apply the same limiter on every consumer. Waiting jobs stay in BullMQ. Limits do not cap backlog size or replace job timeouts. Set SHIELD_TEST_REDIS_PORT to exercise the isolated queue integration locally.

## Prisma

Create a client with `const db = prisma.$extends(prismaProtection(new ConcurrencyLimit(12, 4), 500))` and use the returned client for all protected operations. The query extension covers top-level model and raw queries. The example admits 12 queries per process, four per model, with a shared $raw key for raw queries. Saturation throws BudgetExceeded.

The 500 ms deadline bounds caller wait. Prisma may continue executing a timed-out statement and the slot stays occupied until it settles. Configure server-side statement timeouts and transaction limits separately. Avoid retrying writes on timeout without deduplication. No query arguments or SQL are logged.

## TypeORM

Share a ConcurrencyLimit per DataSource and use `await withQueryRunner(pool, dataSource, runner => runner.manager.find(Order))`. Size the limit below the driver pool size to leave room for migrations and health probes. All calls use the typeorm key. A full pool raises BudgetExceeded before creating a runner.

The callback owns any transaction commit or rollback. The helper awaits connection and release, even when work fails. Do not retain or release the runner yourself. Direct calls through repositories outside the callback bypass this process-local guard.
