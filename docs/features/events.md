# Event-driven architecture

High priority.

## Kafka Consumer Lag Protection

Use `kafkaIntake(consumer, topic, partition, end, next, freeSlots, maxBatch)` on a periodic control loop outside the paused partition. KafkaJS pause/resume applies per partition. Decimal offsets preserve integer precision. Process up to the returned batch size and commit only completed messages. Zero capacity or inconsistent offsets pause intake.

## RabbitMQ Adaptive Prefetch

Create one AdaptivePrefetch per channel. Await `update(channel, healthy, freeSlots)` serially before starting or renewing a consumer. The window rises by one or halves on degradation. Failed broker calls leave state unchanged. The floor is one because zero requests unlimited prefetch. Cancel consumption for a hard pause and enforce a local concurrency cap.

## NATS JetStream Integration

Run `jetstreamWork(limit, msg, 1000, handle)` with explicit acknowledgements. Choose an interval below ack wait. The helper sends progress while the handler runs, acknowledges successful work and requests delayed redelivery on contention or failure. Use idempotent handlers to tolerate lost acknowledgements and bound delivery attempts.

## Poison Message Handling

Call `consumeOrIsolate(message, 3, handle, quarantine)` inside an acknowledged consumer. Supply a trusted one-based delivery number. Before threshold, failures propagate. At threshold the callback must persist the rejected event idempotently by ID. Acknowledge only a resolved result. Failed quarantine propagates for redelivery.

## Queue Backlog Protection

Share `new BacklogLimit(500)` per queue. `enqueue(readDepth, publish)` reserves local in-flight capacity, samples broker depth and rejects overflow before sending. Depth failures propagate. Independent producers and stale samples can race. Configure the broker's queue length cap for a hard global bound.

## Producer Rate Limiting

Wrap broker calls in `publishLimited(bucket, topic, messages.length, send)`. Supply a limiter such as TokenBucket that throws or rejects on denial. A failed publish keeps its charge, so retries also consume capacity. Use a tenant-qualified topic key for tenant isolation.

## Event Priority Scheduling

Use `new PriorityEvents(100)` as a small in-memory dispatch buffer. Call `push(event, priority, ttlMs)` then `next()` when a worker is free. Larger integer priorities go first, preserving arrival order for ties. Expired entries leave before admission or dispatch. A full buffer rejects. Persist work separately if required.

## Live verification

Run `bash scripts/check-brokers.sh` from the repository root with Docker and npm available. The script starts temporary brokers on an internal network without publishing host ports. It checks Kafka partition pause and resume with offset lag, producer rejection, RabbitMQ prefetch and acknowledgement, and JetStream negative acknowledgement followed by redelivery and success. Each broker runs as a single disposable node. The integration does not test broker failover or guarantee exactly-once processing.
