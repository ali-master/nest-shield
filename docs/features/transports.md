# NestJS transport protection

These are opt-in adapters. Register each once per application and supply an authenticated identity. The HTTP guard still skips other transports. Windows start on first use, use milliseconds and reset at the boundary. Each counter has a default capacity of 10,000 live keys. New keys fail closed at capacity. Use a single application instance or route each identity to the same worker. Restarting a worker resets its counters. Never take an identity directly from an unverified payload.

## GraphQL

```ts
import { GraphQLProtection } from "@usex/nest-shield";

export const graphqlGuard = new GraphQLProtection({
  maxDepth: 6, maxComplexity: 150,
  weights: { search: 25 },
  resolver: { limit: 60, windowMs: 60_000 },
}, context => (context as { user: { id: string } }).user.id);
```

Apply `@UseGuards(graphqlGuard)` to the resolver class. To count Nest field resolvers, enable `fieldResolverEnhancers: ["guards"]` in your GraphQL configuration. Alternatively call `graphqlGuard.check(info, context)` at the start of a GraphQL.js resolver. Protect every entry point. Resolver checks occur before protected resolvers execute, after parsing and validation. Keep request size and parser limits in the host.

Root fields have depth one. Each field costs one unless weighted by schema field name. Aliases, fragments and conditional selections count conservatively. Lists do not multiply static costs. A separate safety bound rejects fragment expansion beyond four times the complexity limit plus 100 nodes. Treat validated documents and fragment maps as immutable. Per-identity counters use the parent type and field name, so aliases share usage. Default property reads without guards do not consume resolver calls. A rejected check throws `BudgetExceeded`, which GraphQL reports as a field error. Use your normal GraphQL error formatter to control client details.
