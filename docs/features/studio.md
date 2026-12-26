# Policy Studio and standalone protection

## Run the dashboard locally

From the repository root, run `npm run build:all` and `npm run studio --workspace playground`. Open [Policy Studio](http://127.0.0.1:3010/shield/policies) and make several requests to [the sample route](http://127.0.0.1:3010/search). The fourth request in a minute should be rejected. Increase the search limit to 8, move that rule up, apply the revision and repeat the request. The next trace should show the updated order and the higher limit. No simulated traffic is generated.

The demo binds only to 127.0.0.1 and trusts local users. Do not expose it through a proxy. The regular playground does not mount this editor.

## Install in Nest

```ts
import { Controller, Get, Module, UseGuards } from "@nestjs/common";
import { PolicyBook, PolicyRuntime, PolicyGuard, PolicyDashboardModule } from "@usex/nest-shield";

const book = new PolicyBook({
  rules: [{ id: "search", by: ["tenant", "user"], period: 60_000, limit: 30 }],
});
const runtime = new PolicyRuntime(book);

@Controller()
class SearchController {
  @Get("search")
  @UseGuards(new PolicyGuard(runtime, ctx => {
    const user = ctx.switchToHttp().getRequest().user;
    return { subject: { tenant: user.tenantId, user: user.id } };
  }))
  search() { return { ok: true }; }
}

@Module({
  imports: [
    PolicyDashboardModule.register({
      runtime,
      authorize: (request, access) =>
        request.user?.permissions?.includes("policies." + access) === true,
    }),
  ],
  controllers: [SearchController],
})
export class AppModule {}
```

Authenticate before these guards run. Pass the same runtime to protected handlers and the dashboard. Use an optional second `PolicyRuntime` argument to supply your [quota ledger and meter](quotas.md). Outside Nest, call `runtime.admit(subject, units)` directly. Only calls passing through this runtime appear in the studio. Other guard decisions remain available through [observability](observability.md).

### Access and endpoints

The management module is opt-in. Restrict it to administrators behind TLS. Require separate view and edit permissions in the callback. A writer using the UI needs both. The browser uses same-origin sessions. Keep cookies secure and use your normal CSRF protections. Keep CORS restricted and never trust user-supplied role headers.

| Method | Path relative to the application prefix | Purpose |
| --- | --- | --- |
| GET | `/shield/policies` | View the editor and trace |
| GET | `/shield/policies/events` | Subscribe to server-sent events with view permission |
| POST | `/shield/policies/publish` | Submit JSON with `expectedVersion` and `policy` using edit permission and the `X-Shield-Edit: 1` header |

Authorization runs on each HTTP request, including stream connection. Set session and proxy stream lifetimes to bound access after revocation. Disable proxy buffering. Snapshot changes are sampled every 250 ms with a heartbeat every 15 seconds. Each snapshot contains the current revision, process totals and the latest 25 evaluations. Busy streams can skip older evaluations. The dashboard omits request identities and payloads. Treat rule names, projected balances and aggregate counts as privileged information.

### Read traces and edit

Click a recent decision to inspect it or follow the latest. Checks show the previous usage, projected charge and hard ceiling in order. A passing check can be followed by a denial, in which case no counters are charged. Capacity exhaustion can also reject the entire reservation. An error indicates evaluation could not finish. Counts and history reset with the runtime.

Expand a rule to edit its ID, grouping dimensions, limit, period, rollover or bounded overage. Use the arrows to reorder, add or remove rules. Incoming activity preserves drafts. The editor publishes permanent [policy revisions](policies.md). A successful update immediately affects the next admission, clears temporary overrides and canaries and keeps matching counters. Controller and method overrides still apply. HTTP 400 indicates validation failure. HTTP 409 indicates a stale draft. Discard local edits to reload before applying another change. To undo, publish a previous revision with `book.restore`. Deployment-wide persistence and synchronization remain the application's responsibility.

### Browser check

Install a local Chromium binary with `npx playwright install chromium` or set `CHROMIUM_PATH` to an existing executable. Run `npm run test:studio` to exercise the loopback example, including live rejection, rule reordering, publication, invalid changes and narrow-screen layout.

## Standalone core

Install `@usex/nest-shield` and import `@usex/nest-shield/standalone` in a Node.js process without Nest. The entrypoint does not load decorators, Nest DI, HTTP platforms or the AI SDK. It supports ESM and CommonJS on the [supported runtimes](../compatibility.md).

```ts
import {
  BudgetExceeded, PolicyBook, PolicyRuntime, parsePolicy, withTimeout,
} from "@usex/nest-shield/standalone";

const runtime = new PolicyRuntime(new PolicyBook(
  parsePolicy("limit reports by tenant,user to 20 per daily", "dsl"),
));

export async function readReport(tenant: string, user: string) {
  try {
    runtime.admit({ tenant, user });
  } catch (error) {
    if (error instanceof BudgetExceeded) return { rejected: true, retryAfterMs: error.retryAfterMs };
    throw error;
  }
  return withTimeout(1500, async signal => {
    const response = await fetch("https://reports.example.org/latest", { signal });
    return response.json();
  });
}
```

The same engine backs Nest's rate and throttle decisions, policy runtime and asynchronous resilience operations. No module bootstrap or global singleton is created. Provide verified identity, storage, lifecycle and error translation at your application boundary.

| Standalone API | Behavior |
| --- | --- |
| `WindowBudget` | Fixed per-key windows. Construct with `{limit, windowMs, maxKeys?}` and a reason. `consume(key, units)` returns remaining capacity or throws `BudgetExceeded`. |
| `consumePoints(limiter, key, cost, mode)` | Use a compatible `rate-limiter-flexible` limiter. Returns an admission decision with remaining points, reset time and simulated denial. Use independent limiter namespaces for shadow and enforcement. Infrastructure errors propagate. |
| [Quota and usage APIs](quotas.md) | Multi-dimensional ledgers, credits, calendar rules, metering and threshold delivery. |
| [Policy APIs](policies.md) | Policy books, validation, composition, simulation, refresh and ordered runtime traces. |
| [AI budgets](ai.md) | Model selection, budgets, failover, streaming, agent limits and structural middleware. |
| [Resilience APIs](resilience.md) | Bulkheads, retry budgets, retries, deadlines, scoped signals and request coalescing. A full pool throws `BudgetExceeded`, a timeout raises `TimeoutError`, and the default retry classifier checks transient connection codes. |

### Migrating to 2.0.0

Nest peers are now optional at installation time. Nest applications must explicitly install the [matching companion packages](../compatibility.md#nest-companion-packages) and one chosen HTTP platform before importing the Nest entrypoints. The package root and the legacy `/core` entrypoint retain their Nest contracts. Use `/standalone` for dependencies that cannot load Nest. Keep guards, decorators, transport adapters, tenant pools, the MCP wrapper and the management module in the Nest host. Existing HTTP error classes remain available on Nest paths.

For release verification, `npm run test:package` installs the tarball into an isolated consumer without Nest peers, typechecks it and runs the standalone example, including checks that Nest is absent. Separate consumers exercise the Nest entrypoints and dashboard packaging on both HTTP adapters.
