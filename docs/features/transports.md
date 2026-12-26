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

## WebSocket gateways

```ts
import type { Server } from "socket.io";
import { WebSocketProtection } from "@usex/nest-shield";

export function afterInit(server: Server) {
  const limits = new WebSocketProtection({
    connections: 3,
    messages: { limit: 100, windowMs: 60_000 },
    events: { write: { limit: 5, windowMs: 60_000 } },
  }, socket => socket.data.user.id);
  server.use(limits.middleware);
}
```

Install this in your Nest Socket.IO gateway's `afterInit` after authentication, as the final namespace middleware. Use one instance across namespaces to share counters. Connections are concurrent slots per identity. Disconnecting releases a slot and reconnecting keeps the message budget. Each incoming packet consumes the overall message quota before the event quota, including attempts denied by the event quota. Unlisted events use only the overall quota. Rejected connections trigger `connect_error`. Packet middleware errors go to the server socket's `error` listener and skip event handlers. Socket.IO catch-all listeners run before packet middleware, so keep application actions in named handlers. This adapter does not cover raw WebSocket frames or outbound broadcasts.

## gRPC

```ts
import { RpcException } from "@nestjs/microservices";
import { GrpcProtection } from "@usex/nest-shield";

export const grpc = new GrpcProtection({
  calls: { limit: 30, windowMs: 60_000 },
  incoming: { limit: 300, windowMs: 60_000 },
  outgoing: { limit: 500, windowMs: 60_000 },
  identify: ctx => ctx.getArgByIndex(2).authenticatedUser.id,
}, RpcException);
```

Install the Nest gRPC transport and its usual peers in the host. Pass its own `RpcException` class. Attach `@UseInterceptors(grpc)` to gRPC controllers after populating the verified principal on the call. Use a singleton per policy. Calls share budgets per identity, controller and method. Missing identity yields UNAUTHENTICATED (16). Exhaustion yields RESOURCE_EXHAUSTED (8).

Each RPC consumes one call. Optional incoming and outgoing limits count individual messages, including unary ones. For `@GrpcStreamMethod`, consume the incoming observable once and propagate errors. A stream error terminates delivery. Earlier elements remain charged and already executed side effects are not rolled back. Raw `@GrpcStreamCall` handlers and other RPC transports are outside this interceptor's contract.
