
# AI workload protection

## Token accounting

```ts
import { TokenBudget } from "@usex/nest-shield";
const tokens = new TokenBudget({ limit: 10_000, windowMs: 60_000 });
const account = { tenant: "acme", user: "alice" };
const settle = tokens.reserve(account, { input: 400, output: 1000 });
settle({ input: 389, output: 712 });
console.log(tokens.usage(account));
```

Derive the account from authentication. Reserve a conservative upper bound before starting the model and settle exactly once from reported totals. Input and output are non-negative safe integers with a positive combined estimate. Outstanding reservations count immediately. Reconcile to zeros only when no usage occurred. If usage is unknown, leaving the reservation charged is conservative. Actual overruns count against future calls. Set provider limits too, since already generated work cannot be undone.

Use a singleton per budget. Fixed windows start at reservation and reset after `windowMs`. Late settlements belong to the original window. Counters are process-local with a capacity of `maxKeys` (default 10,000). Route a budget to a single owner across replicas. No prompts or model responses are stored.


## Cost budgets

```ts
import { CostBudget } from "@usex/nest-shield";
const spend = new CostBudget({ perUser: 100_000, perTenant: 500_000, windowMs: 3_600_000 });
const priced = spend.priced({ input: 2, output: 6 });
const settleCost = priced.reserve({ user: "alice", tenant: "acme" }, { input: 200, output: 500 });
settleCost({ input: 160, output: 440 });
```

Choose one integer unit such as nanodollars for caps and per-token prices. Prices are illustrative. No provider pricing is fetched. Use one `CostBudget` with multiple `priced` views to share spend across models. Both user-within-tenant and tenant caps must admit the estimate. `spend.usage(account)` includes pending reservations. Reset windows start separately for each user and tenant. Account for caching, other modalities and fees separately if your provider charges them differently.


## Model selection

`new ModelPolicies({ standard: [tokens, spend.priced(standardPrices)], premium: [premiumTokens, spend.priced(premiumPrices)] })` associates each allowed identifier with one or more budgets. Resolve with `policies.forModel(id)` before invoking a model. Use your own trusted provider-qualified IDs where names overlap. Unlisted models fail closed. When a later budget rejects, earlier reservations are released. Use a single shared instance for an aggregate cap. Each configured budget must be distinct and support zero-usage settlement.


## Streaming output

```ts
import { limitTokenStream, TokenBudget } from "@usex/nest-shield";
export async function consume(open: (signal: AbortSignal) => AsyncIterable<{ text: string; tokens: number }>) {
  const budget = new TokenBudget({ limit: 500, windowMs: 60_000 });
  const chunks = limitTokenStream(budget, {tenant: "acme", user: "alice"},
    {input: 20, output: 100}, open, chunk => chunk.tokens);
  for await (const chunk of chunks) console.log(chunk.text);
}
```

Pass a shared budget for cross-call limits. Supply exact incremental counts, not cumulative totals or character lengths. Pass the supplied signal through to a cancellable source. An exact boundary emits the final chunk and stops generation. An over-limit chunk is charged but withheld and throws `BudgetExceeded`. Early loop exit closes the input iterator. Input is charged as estimated and output as counted, including on failure. The optional final argument is the caller's AbortSignal. Use a provider-side cap for streams with usage available only at completion.


## Provider failover

Call `providerFailover({ primary, standby }, ["primary", "standby"], isTransient, signal)` with trusted closures that accept an optional AbortSignal and return a promise. Validate the entire route before sending any data. Each approved ID is tried at most once. The classifier receives the error and failed provider ID. Return true only for retryable failures. Abort and budget errors stop the chain.

Authorize each destination for the tenant and data class. Reserve each provider's own budget inside its closure. Only replay idempotent work before output or side effects. Returning a stream ends failover. Subsequent stream failures are not retried.

## Vercel AI SDK

Install `ai@7` and your chosen provider in the application. This integration is tested with the v4 model specification. Supply a model object to the SDK.

```ts
import { generateText, wrapLanguageModel } from "ai";
import { shieldAiMiddleware, TokenBudget } from "@usex/nest-shield";
const shared = new TokenBudget({ limit: 5000, windowMs: 60_000 });
export function answer(model: Parameters<typeof wrapLanguageModel>[0]["model"], prompt: string) {
  const middleware = shieldAiMiddleware(shared, {tenant: "acme", user: "alice"},
    {input: 800, output: 250});
  return generateText({ model: wrapLanguageModel({ model, middleware }), prompt });
}
```

Create middleware per authenticated account and call. It clamps the provider's `maxOutputTokens`, reserves before each model attempt and reconciles reported input and output totals from generation or the final stream event. Consume the stream through completion. Missing totals retain their estimate. Failure or cancellation without a report keeps the full reservation. Count all prompt context in the input estimate. SDK retries and agent steps are separate attempts. Use a priced or composed budget instead of the token budget when required. NestShield has no runtime dependency on `ai`.


## Agent execution

Create one `new AgentBudget({ maxSteps: 8, maxTools: 4, durationMs: 30_000 }, signal)` per run. Use `await budget.step(signal => plan(signal))` around every reasoning step and `await budget.tool(signal => execute(signal))` around each tool attempt. Both consume a slot before invoking the callback, including parallel and failed calls. Reaching one count limit blocks that kind of work. The shared deadline starts at construction. Forward `budget.signal` to nested operations and cancel on client disconnect. A timeout ends the caller's wait. Non-cooperative work can continue. This budget does not install hooks automatically.

## MCP tools

```ts
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpToolProtection } from "@usex/nest-shield";
const tools = new McpToolProtection({
  read: { maxConcurrent: 2, maxQueue: 5, rules: [
    { id: "calls", by: ["tenant", "user", "operation"], limit: 30, period: 60_000 },
  ] },
});
export function register(server: McpServer, principal: { tenant: string; user: string }) {
  server.registerTool("read", {}, extra => tools.execute("read", principal,
    async () => ({content: [{type: "text" as const, text: "ok"}]}), extra.signal));
}
```

For a per-session server, capture the verified principal at registration. On a shared server derive it from authenticated request context on every invocation. Use the same protection instance across sessions. Unlisted tools fail closed. Each listed tool has an independent concurrency pool. Quotas charge after acquiring a slot. Include `operation` in the dimensions for per-tool quotas or omit it and use matching IDs for shared quotas. An optional second constructor argument supplies a shared ledger. Forward the cancellation signal to the underlying operation too. Authorize inputs separately and map internal errors to safe tool responses.
