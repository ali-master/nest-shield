
# Quota policy management

## Versions and rollback

```ts
import { PolicyBook, QuotaGuard, QuotaLedger } from "@usex/nest-shield";
export const book = new PolicyBook({
  rules: [{ id: "requests", by: ["tenant", "user"], period: 60_000, limit: 50 }],
});
const ledger = new QuotaLedger();
export const guard = new QuotaGuard(ledger, ctx => ({
  subject: ctx.switchToHttp().getRequest().user.quotaSubject,
  rules: book.current.policy.rules,
}));
```

Use a singleton book and attach the guard after authentication. Policies use [quota rules](./quotas.md). Each document contains 1–256 rules. IDs are unique, 1–128 characters using letters, digits, dot, underscore and hyphen. The validator rejects unknown properties, duplicate dimensions, unsafe totals and invalid periods. `validatePolicy(input)` returns a parsed copy.

The initial version is 1. Review `book.history()`, publish with `book.publish(document, expectedVersion)` or undo with `book.restore(oldVersion, expectedVersion)`. A stale expected version rejects the edit. A restore appends a new version. Review copies never change live data. The second constructor argument controls retained revisions (default 100). State is process-local. Persist approved documents separately and coordinate writers across replicas. Changing policy does not zero the ledger or edit legacy monitoring records.
