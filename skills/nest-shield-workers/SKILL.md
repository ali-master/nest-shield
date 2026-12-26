---
name: nest-shield-workers
description: "Apply NestShield capacity limits to BullMQ, Kafka, RabbitMQ, JetStream, database pools, Prisma, TypeORM, MongoDB, Drizzle or Sequelize. Use for backlog, poison messages, N+1 queries and transaction budgets."
---

# NestShield Workers and Databases

## Budget the full path

Map producer, broker, delivery attempt, handler, transaction and acknowledgement. Measure queue depth separately from active jobs. Compute the maximum concurrent database work across all replicas, including nested queries and retry attempts. Reserve headroom for unrelated operations.

On 3.0.0 choose the driver-specific integration from [Broker flow and driver ownership](references/workers.md). Keep one shared admission limit per constrained pool, and one transaction budget per managed transaction. A caller timeout can leave a live query occupying a connection.

Verify with a bounded fixture. Saturate one partition, preserve progress on another, inject one failed write and retry the same message. Confirm commit before acknowledgement, no duplicate durable effect, and no leaked permit. Record which broker or database actually ran.

## Check the contract

```ts
import assert from "node:assert/strict"
import { TransactionBudget, BudgetExceeded, queryFingerprint } from "@usex/nest-shield/standalone"

const budget = new TransactionBudget(500, 2, 3, () => 0)
await budget.run(2, async () => 1)
await assert.rejects(budget.run(2, async () => 2), BudgetExceeded)
assert.equal(queryFingerprint("SELECT 1"), queryFingerprint("SELECT 2"))
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
