# Registration and failure paths

## GraphQL

Attach `@UseGuards(graphqlGuard)` to protected resolvers or call `check(info, context)` in GraphQL.js. Count Nest field resolvers by enabling the guards field resolver enhancer. Match the context extractor to verified authentication. Keep the document immutable after validation.

Depth starts at one. Use schema field names for weights. Aliases share the resolver quota. Fragments and conditional selections contribute to static cost, list length does not multiply it. Bound pagination separately. Verify a fragment query, an alias and a field error. Production clients can receive GraphQL errors even when HTTP status is 200.

## Socket.IO

Install `server.use(limits.middleware)` on the intended namespace during `afterInit` after authentication. Configure `WebSocketProtection` with connections, messages and per-event windows. Disconnect releases a connection slot. Reconnect does not reset message usage. Overall quota is charged before the event-specific quota. Handle connection failures through connect_error and packet failures at the server error listener. Keep effects in named handlers because catch-all listeners can precede packet middleware. Raw WebSocket frames and outgoing broadcasts need their own controls.

## RPC and messages

Use `GrpcProtection(options, RpcException)` as a Nest interceptor with calls, optional incoming and outgoing limits, and an identify function. Obtain RpcException from the host's @nestjs/microservices. Missing identity yields status 16, exhaustion status 8. Count unary messages too. Consume a streaming observable once. An error stops later messages and cannot reverse earlier effects. Raw GrpcStreamCall handlers are outside this adapter.

For broker handlers use `MessageProtection(pool, {limit: 100, windowMs: 1000}, RpcException)`. One subscription spends one unit per topic, subject or pattern. Distinguish similarly named destinations. Check slot release on completion, error and unsubscribe.

## Development-only checks

With the **3.4.0** exports present, `persistedQuery` resolves a registered document and rejects an unknown or mismatched one. Authorize variables independently. `socketMessage` parses raw JSON per event with byte, rate and schema checks. Do not feed an already parsed Socket.IO object into a raw-text parser.
