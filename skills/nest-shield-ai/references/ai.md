# Provider and tool boundaries

## Generation in 3.0.0

- Charge reported input and output tokens separately. Use integer price units consistently across models. Reconcile only confirmed unused units. `DistributedAIBudget` is an explicit shared-state path. A process-local budget resets with its owner.
- Create `shieldAiMiddleware` per authenticated account and call, sharing the underlying budget. Check the installed AI SDK middleware contract before calling wrapLanguageModel. The host supplies the SDK. Consume the final stream event so the reservation can settle. A retry or subsequent agent step can start another billable attempt.
- `limitTokenStream` needs incremental token counts. Convert cumulative reports to deltas. A character count can differ greatly from a tokenizer count. Stop the producer on cancellation. `reconcileTokens` is useful for comparing estimates and final usage.
- `AIGateway`, `selectModel` and `providerFailover` require a trusted set of eligible destinations. Check privacy and budget per attempt. Once output or a write has occurred, automatic replay can duplicate it. Limit `SemanticCache` to authorized, non-sensitive answers with a scope incorporating tenant, permissions, model and prompt version. Apply `promptPrivacy` before transmission and avoid raw prompt telemetry.

## Execution

Use one `AgentBudget` per workflow for step count, tool count and elapsed time. Wrap each attempt with step or tool and pass the supplied signal onward. `AgentLoopGuard` takes a stable, non-secret argument key. Repeated failed calls count too. `protectedTool` validates input and invokes an authorization callback. `McpToolProtection` comes from the Nest package root. Authorize the requested resource in application code. A tool name alone is insufficient authority.

## Development exports from 3.9.0

`limitStreamCost` withholds an over-budget chunk but cannot reverse upstream generation. Pass the same controller to the provider. Reuse a `SharedAgentBudget` tree in one process. For distributed slot limits use `WorkflowSlots` with the workflow identity. `approvedTool` requires a trusted review callback bound to actor, call ID and exact input. Enforce one-time consumption there. Use `validatedOutput` on returned values and `agentProjection` after row authorization. Limit authorized retrieval with `retrievalBudget` before generation. Treat `forecastSpend` as an estimate and keep hard limits independent.
