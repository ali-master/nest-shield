# 3.9.0 · AI & Agent Protection

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 259. AI Streaming Cost Enforcement

Wrap an async iterable with limitStreamCost(source, limit, incrementalCost, controller). Use integer cost units and pass the same abort signal to the upstream request. The over-budget chunk is withheld and the iterator closes. Upstream generation may already have incurred costs.

[Executable example](../../test/engine/stream-cost.spec.ts)
