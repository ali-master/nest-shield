# Traffic shaping and admission

Reserve capacity fairly before tuning budgets, byte limits and routing policies.

## Concurrency limiting

These controls are exported by both the root and `@usex/nest-shield/standalone`. Share instances across requests. Limits apply within one process.

```ts
import { ConcurrencyLimit } from "@usex/nest-shield/standalone";
const pool = new ConcurrencyLimit(32, 4);
export const read = <T>(userId: string, operation: () => Promise<T>) => pool.run(userId, operation);
```

At most 32 operations can run together and at most four per authenticated identity. To protect a service, share a key across callers. Excess work throws `BudgetExceeded` immediately. For event-driven lifetimes call `acquire(key)` and invoke the returned idempotent release function on every terminal path. `running` counts all held slots.
