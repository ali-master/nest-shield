---
name: nest-shield-ai
description: "Use NestShield for LLM token and cost budgets, Vercel AI SDK middleware, model routing, agent loops, MCP tool permissions, semantic caching and retrieval limits. Use for cancelled streams, retries or missing usage reports."
---

# NestShield AI and Agent Safety

## Account for each attempt

Identify the provider API or middleware version, tenant and user, request attempts, tool permissions and whether output has started. Count the complete input including retrieved context. A request cap does not bound generated cost.

1. For 3.0.0 use a shared `TokenBudget`, a priced `CostBudget` or `ModelPolicies`. Reserve a conservative upper bound before starting the provider. Set output limits at the provider too.
2. Select the stream or tool path in [Provider and tool boundaries](references/ai.md). Settle once using actual totals. Keep the estimate when final usage is unavailable. Send cancellation through every layer that accepts it.
3. Exercise an exact-budget completion, partial output followed by cancellation, missing totals, a denied tool, a retry and another tenant. Inspect both user and tenant balances. Use deterministic provider fixtures to avoid paid calls.

## Check the contract

```ts
import assert from "node:assert/strict"
import { TokenBudget, BudgetExceeded } from "@usex/nest-shield/standalone"

const budget = new TokenBudget({ limit: 100, windowMs: 60000 })
const owner = { tenant: "team", user: "alice" }
const settle = budget.reserve(owner, { input: 20, output: 80 })
assert.throws(() => budget.reserve(owner, { input: 1, output: 1 }), BudgetExceeded)
settle({ input: 20, output: 10 })
assert.deepEqual(budget.usage(owner), { input: 20, output: 10 })
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
