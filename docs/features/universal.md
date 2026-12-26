# 4.0.0 · Universal Protection Platform

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Test a Fetch handler

```js
import { edgeProtection, edgeWindow } from "@usex/nest-shield"

const gate = edgeWindow(1, 60000, request => new URL(request.url).pathname)
const handler = edgeProtection(gate, async () => new Response("OK"))
const request = new Request("https://example.test/items")
await handler(request)
if ((await handler(request)).status !== 429) throw new Error("Expected rate limiting")
```

## 285. Framework-Agnostic Adapter API

Implement a RequestGate accepting method, URL and headers and returning an explicit allow or a denial with status 401, 403, 429 or 503. evaluateGate rejects malformed decisions. Web requests supply absolute URLs and Headers. Node requests usually supply a relative URL and header object. Normalize inside the gate before computing keys.

[Executable example](../../test/engine/adapter.spec.ts)

## 286. Official Express & Fastify Packages

Build the standalone tarballs with npm run pack:modules and install the relevant file from packages/dist. Import expressProtection from @usex/nest-shield-express for app.use(expressProtection(gate)). Import fastifyProtection from @usex/nest-shield-fastify for app.addHook("onRequest", fastifyProtection(gate)). Express forwards errors to next. Fastify uses rejected promises. Neither adapter needs NestJS.

[Executable example](../../test/engine/express.spec.ts)

## 287. Hono & Elysia Integration

Import honoProtection from @usex/nest-shield-hono and register app.use("*", honoProtection(gate)). For Bun applications use app.onBeforeHandle(elysiaProtection(gate)) from @usex/nest-shield-elysia before declaring routes. Both use native Request and Response objects.

[Executable example](../../test/engine/hono.spec.ts)

## 288. Edge Runtime Engine

Import edgeProtection and edgeWindow from @usex/nest-shield-edge. Export edgeProtection(edgeWindow(limit, windowMs, key), handler) as a fetch handler. Counters live within one isolate. Exhausted identity capacity returns 503 without evicting active counters. Use a shared gate when replicas must agree.

[Executable example](../../test/engine/edge.spec.ts)

## 289. Protection Sidecar

Call protectionSidecar(gate).listen(8081, "127.0.0.1") from @usex/nest-shield-sidecar. A neighboring service sends the intended HTTP method, path and selected headers. Proceed only on 204. Denials use the gate status and exceptions return 503. Bodies are discarded. Keep the listener private, set caller deadlines and close the server at shutdown.

[Executable example](../../test/engine/sidecar.spec.ts)

## 290. Extensible Control Plane API

Expose controlApi(backend) from @usex/nest-shield-control-plane through a Web Request server. GET, PUT and DELETE operate on /v1/{policies|services|environments}/{name}. Names use letters, digits, underscore or hyphen up to 128 characters. PUT accepts JSON objects up to 1 MiB. Authorize every route against trusted identities, validate domain schemas and persist events in the backend. Return undefined for missing reads. DELETE should be idempotent. Use TLS and external rate limits.

[Executable example](../../test/engine/control-api.spec.ts)

## Installing standalone builds

Run `npm run pack:modules` at the repository root, followed by `node scripts/check-modules.mjs`. Set `SHIELD_TEST_BUN=1` for the additional runtime. Install only the required archives from `packages/dist`. A built archive does not imply publication to a registry.

| Package suffix after @usex/nest-shield- | Example export | Runtime setup |
| --- | --- | --- |
| engine | UnifiedRuntime | Supply the book and ledger |
| policies | validatePolicy | Pass a policy document |
| plugin-sdk | PluginRegistry | Register trusted plugins |
| express | expressProtection | Express middleware |
| fastify | fastifyProtection | onRequest hook |
| hono | honoProtection | Hono middleware |
| elysia | elysiaProtection | onBeforeHandle hook |
| edge | edgeProtection | Fetch request handler |
| sidecar | protectionSidecar | Private Node HTTP server |
| control-plane | controlApi | Authorized management backend |
| storage-redis | RedisState | Supply a script client, or use functionState or valkeyState |
| storage-postgres | postgresState | Pass a connected pg pool |
| storage-dynamodb | dynamoState | Adapt AWS SDK getItem and putItem |
| testing | startTestService | Supply GenericContainer from testcontainers |
| cli | policyTypes | Run the shield-policy executable |

The storage packages share the AtomicState contract. The application owns the clients and closes them at shutdown. See the [backend guide](backends.md) for initialization, expiry and conflict handling.

### Policy CLI

Run these commands after installing the CLI archive. Input files are JSON. The generated test suite imports the main package, which must be installed in the target application.

```sh
npx --no-install shield-policy types policy.json > policy.d.ts
npx --no-install shield-policy tests policy.json > policy.test.mjs
node --test policy.test.mjs
npx --no-install shield-policy openapi openapi.json 100 60000 > routes.json
```

The OpenAPI command produces a map keyed by HTTP method and path. Review the suggested limits and select a policy document from that map before generating types or tests. Invalid input exits with an error.
