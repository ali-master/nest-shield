# 3.9.0 · AI & Agent Protection

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Charge one child workflow

```js
import { SharedAgentBudget, limitStreamCost } from "@usex/nest-shield"

const workflow = new SharedAgentBudget(100)
const agent = workflow.child("summarizer", 20)
async function* chunks() {
  yield { text: "One", cost: 5 }
  yield { text: "Two", cost: 4 }
}
for await (const chunk of limitStreamCost(chunks(), agent.remaining(), c => c.cost)) {
  agent.charge(chunk.cost)
}
if (workflow.remaining() !== 91) throw new Error("Unexpected spend")
```

## 259. AI Streaming Cost Enforcement

Wrap an async iterable with limitStreamCost(source, limit, incrementalCost, controller). Use integer cost units and pass the same abort signal to the upstream request. The over-budget chunk is withheld and the iterator closes. Upstream generation may already have incurred costs.

[Executable example](../../test/engine/stream-cost.spec.ts)

## 260. Shared Agent Budget

Create one SharedAgentBudget per local workflow. Pass child(name, cap) to subagents. A successful charge debits every ancestor. A failed ancestor check leaves the child unchanged. Retain each child instance for its full lifetime.

[Executable example](../../test/engine/agent-budget.spec.ts)

## 261. Multi-Agent Concurrency Control

Use WorkflowSlots(redisState, agents, tools) on every worker. Call run(workflowId, kind, work) with agent or tool. Limits are independent per workflow. Respect the AbortSignal when distributed lease renewal fails.

[Executable example](../../test/engine/agent-slots.spec.ts)

## 262. Human Approval Policies

Wrap sensitive execution in approvedTool(request, review, execute). The trusted review callback must authenticate an independent human and consume a single-use decision bound to callId, actor, tool and exact input. The wrapper snapshots input and rejects expired, denied or self-approved calls.

[Executable example](../../test/engine/human-approval.spec.ts)

## 263. Tool Output Validation

Call validatedOutput(tool, schema, maxBytes) before sending a result back to a model. Only the parsed value is returned. Use JSON-compatible schemas that remove private fields. The byte limit applies to serialized output, so cap upstream reads independently.

[Executable example](../../test/engine/tool-output.spec.ts)

## 264. Agent Data Access Boundaries

Use agentProjection(grants, agentId, resourceId, record) after verifying row ownership. Map agents to exact tenant-qualified resource IDs and allowed top-level fields. Missing grants fail closed. Nested permitted fields are copied in full, so flatten sensitive objects first.

[Executable example](../../test/engine/agent-data.spec.ts)

## 265. RAG Retrieval Budget

Pass ranked, authorized documents with token and incremental cost estimates to retrievalBudget. The function returns the longest prefix fitting document count, token and cost limits. Reserve room for instructions and generated tokens separately.

[Executable example](../../test/engine/rag-budget.spec.ts)

## 266. AI Budget Forecasting

Pass cumulative spend in one currency and timestamped samples to forecastSpend(samples, budget, horizonMs). It estimates projected spend, remaining time and whether demand will exceed the budget. Restart sampling at period resets. Forecasts are advisory.

[Executable example](../../test/engine/spend-forecast.spec.ts)
