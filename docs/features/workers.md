# Messaging and database capacity

Protect message handlers, workers, queries and connections with the shared admission controls.

## NestJS microservices

Attach `@UseInterceptors(new MessageProtection(pool, {limit: 100, windowMs: 1000}, RpcException))` to message handlers. Import RpcException from @nestjs/microservices and create one shared `new ConcurrencyLimit(16, 4)` for 16 active handlers overall and four per destination.

Kafka topics, NATS subjects and RabbitMQ/TCP patterns each consume one local budget unit per subscription. Identical names share a key. Invalid destinations fail with INVALID_ARGUMENT and exhausted budgets with RESOURCE_EXHAUSTED. Slots release on completion, error or unsubscribe. HTTP passes through. Configure acknowledgements, retry delays and dead lettering in the transport.
