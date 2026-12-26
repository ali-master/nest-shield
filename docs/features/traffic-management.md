# 3.6.0 · Intelligent Traffic Management

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 235. Weighted Fair Queuing

Enqueue jobs with push(tenant, job, estimatedCost) and call take when a worker is free. Virtual finish times divide cost by tenant weight. Equal finishes preserve insertion order. The queue is process-local, defaults to 1000 jobs and sorts on dispatch.

[Executable example](../../test/engine/weighted-queue.spec.ts)
