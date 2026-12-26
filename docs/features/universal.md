# 4.0.0 · Universal Protection Platform

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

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
