# AI gateway and agent security

Medium priority.

## Centralized AI Gateway

Register provider adapters in a Map keyed by model ID. Construct `new AIGateway(providers, policies, filter)` and call `generate(account, model, prompt, estimate)` with server-owned estimates. Each adapter must enforce maxOutput and return text and usage. Reservations span providers using the same budget. An ambiguous provider failure retains its estimate until expiry. Use the existing streaming middleware for streams.

## AI Request Routing

Call `selectModel(org, routes, maxCost, maxLatencyMs)` before gateway dispatch. Refresh capacity and latency from trusted metrics. Eligible models are ordered by lowest estimated cost, fastest response, then most available slots. A missing match denies the request. Selection is advisory so acquire capacity at dispatch.

## Semantic Cache

Use `new SemanticCache(200, 0.97)` for eligible, non-sensitive answers. Supply a server-computed scope such as JSON.stringify([tenant,user,permissionVersion,model,embeddingVersion,policyVersion]) on put and get after authorization. Supply compatible embeddings. Cosine similarity is approximate and can return an incorrect answer. Expiry is in milliseconds. Skip side effects and personalized decisions.

## Prompt Privacy Filter

Supply `promptPrivacy(knownSecrets)` as the gateway filter before dispatch, embedding or logging. It replaces literal secrets longest first and recognizes common email, bearer and long-number patterns. This heuristic can miss sensitive content or mask innocent values. Enforce data classification separately.

## Tool Permission Policies

Wrap each tool with `protectedTool(name, schema, authorize, execute)`. Register only wrapped tools. Pass the authenticated actor separately from model output. A strict schema transforms arguments before the application checks resource permissions. Only explicit true runs the tool. Repeat authorization at the resource boundary for mutable grants.

## Agent Loop Detection

Instantiate `new AgentLoopGuard(40, 3)` per run. Call `check(toolName, stableArgumentKey)` before each invocation using a non-sensitive canonical fingerprint. Repeating the same suffix three times, including alternating tools, stops the run. The absolute call cap bounds memory. Use AgentBudget alongside it for time and step limits.

## AI Usage Reconciliation

Record total metered tokens in UsageJournal for one request. `reconcileTokens(ledger, usageId, provider, requestId, reported)` previews the signed token delta. Pass true to apply a durable correction. Scope provider IDs by billing account. Duplicate receipts are idempotent and changed totals for a settled receipt conflict. Price adjustments and live budget windows are separate.
