# Messaging and database capacity

Protect message handlers, workers, queries and connections with the shared admission controls.

## NestJS microservices

Attach `@UseInterceptors(new MessageProtection(pool, {limit: 100, windowMs: 1000}, RpcException))` to message handlers. Import RpcException from @nestjs/microservices and create one shared `new ConcurrencyLimit(16, 4)` for 16 active handlers overall and four per destination.

Kafka topics, NATS subjects and RabbitMQ/TCP patterns each consume one local budget unit per subscription. Identical names share a key. Invalid destinations fail with INVALID_ARGUMENT and exhausted budgets with RESOURCE_EXHAUSTED. Slots release on completion, error or unsubscribe. HTTP passes through. Configure acknowledgements, retry delays and dead lettering in the transport.

## BullMQ

Use `new Worker("invoice", processor, {connection, ...bullWorkerLimits(4, {limit: 30, windowMs: 1000})})` with BullMQ. The helper validates positive integers and produces native concurrency and limiter options. Four jobs can run per worker and the Redis queue admits up to 30 starts per second across identically configured workers.

Apply the same limiter on every consumer. Waiting jobs stay in BullMQ. Limits do not cap backlog size or replace job timeouts. Set SHIELD_TEST_REDIS_PORT to exercise the isolated queue integration locally.
