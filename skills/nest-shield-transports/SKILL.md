---
name: nest-shield-transports
description: "Wire NestShield into GraphQL resolvers, Socket.IO gateways, gRPC calls or Nest microservice message handlers. Use when an HTTP guard misses events, subscriptions or streaming RPCs."
---

# NestShield Nest Transports

## Choose the actual invocation point

The HTTP guard does not protect all Nest execution contexts. Identify the protocol, actual resolver or handler, authenticated principal, lifetime and rejection channel. Import the transport classes from the package root in 3.0.0. Supply the application's own transport peers.

Use [Registration and failure paths](references/transports.md) before wiring. Create a shared instance per intended budget. Authenticate before admission, then test the native client. Record whether the operation was admitted, whether any prior items had already executed and how the client learned of rejection. A Nest HTTP 429 assertion does not exercise a stream.

Test a second identity, exhaustion, disconnect or unsubscribe, and the next accepted operation. For broker redelivery establish acknowledgement and dead-letter behavior in the consumer.

## Check the contract

```ts
import { GraphQLProtection } from "@usex/nest-shield"

type Context = { user: { id: string } }
export const graphqlGuard = new GraphQLProtection({
  maxDepth: 6, maxComplexity: 150,
  weights: { search: 25 },
  resolver: { limit: 60, windowMs: 60000 }
}, ctx => (ctx as Context).user.id)
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
