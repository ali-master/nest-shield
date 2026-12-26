# Broker flow and driver ownership

## Bound intake before dispatch

- `bullWorkerLimits` supplies worker concurrency and queue limiter options. Multiply worker concurrency by process count. Keep the queue limiter consistent across consumers. Use `BacklogLimit.enqueue` to check depth before publishing. It only reserves local in-flight capacity.
- Sample `kafkaIntake` on an independent timer so a paused partition can resume. Use the broker end and next offsets for the same topic and partition. Avoid committing unprocessed records.
- Serialize `AdaptivePrefetch.update` per RabbitMQ channel. Reduce intake when downstream capacity disappears. Use `jetstreamWork` with explicit acknowledgement and a progress interval shorter than the broker's acknowledgement timeout.
- `consumeOrIsolate` needs a trusted delivery count. Quarantine durably before acknowledging. Deduplicate effects in the same transaction or by an idempotency key. `publishLimited` charges a batch before sending. `PriorityEvents` orders a bounded, local buffer and cannot replace a durable broker.

## Hold a permit for the right lifetime

| Driver | Integration | What to verify |
| --- | --- | --- |
| pg | `withPgClient` | Release on checkout and query failures, cap below pool size |
| Prisma | Use the client returned by `$extends(prismaProtection(...))` | A timed-out query still owns its slot until settlement |
| TypeORM | `withQueryRunner` | Use the provided runner and release it on all paths |
| MongoDB and Mongoose | `mongoOperation` | Forward the supplied options into the actual query |
| Drizzle | `drizzleQuery` | Authorize trusted operation and cost before executing the builder |
| Sequelize | `SequelizeProtection` | Cover the whole managed transaction with one outer permit |

Use `RepeatedQueries.run` around each request and observe statements at the driver boundary. Keep fingerprints in diagnostics instead of raw SQL. Put `TransactionBudget.check()` before completing a managed transaction. Let rejection escape the callback to trigger rollback. Use actual server-side statement deadlines where supported.

When working in the source repository, `scripts/check-databases.sh` and `scripts/check-brokers.sh` exercise disposable integrations with Docker. A unit test of one wrapper does not establish broker or driver behavior.
