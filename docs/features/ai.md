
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
