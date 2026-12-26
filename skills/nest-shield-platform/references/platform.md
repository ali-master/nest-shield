# Package boundaries and adapters

## Published 3.0.0 surface

| Entry | Select it for |
| --- | --- |
| `@usex/nest-shield` | Nest modules, decorators, guards and framework-specific integrations |
| `@usex/nest-shield/standalone` | Engine code from an existing main package install |
| `@usex/nest-shield-engine` | Independent engine installation without Nest |
| `@usex/nest-shield-policies` | Parsing, validation, simulation, ledger operations and policy diffs |
| `@usex/nest-shield-plugin-sdk` | The extension registry and plugin types |

Choose one source for shared class identity. Separate archives can contain distinct copies of a class. A cross-package instanceof check may fail. Compile against public entry points using the consumer's module settings. Avoid imports through dist or src.

Register trusted implementations with apiVersion 1. Kinds and methods are adapter read/write, detector score, policy allow and integration emit. Duplicate names reject across kinds. Resolve by kind and name. The host must invoke the extension. Drain work before unregistering and await disposal. Plugins run with host privileges.

## Development builds targeting 4.0.0

Check the installed exports first. In the NestShield source repository, `npm run pack:modules` builds local archives. Test with `node scripts/check-modules.mjs`. The extra packages use the `@usex/nest-shield-` prefix.

- `express` exposes `expressProtection(gate)` for app.use. `fastify` exposes `fastifyProtection(gate)` for onRequest. Node requests can carry relative URLs and object headers.
- `hono` supplies `honoProtection` for middleware. `elysia` supplies `elysiaProtection` for onBeforeHandle. `edge` uses Fetch and exports `edgeProtection` and isolate-local `edgeWindow`. Web Requests have absolute URLs and Headers.
- A RequestGate returns an explicit allowed decision or a denial with 401, 403, 429 or 503. Check malformed decisions and do not call the protected handler after a denial.
- `sidecar` exposes `protectionSidecar` on a private HTTP listener. Forward method, path and selected headers. Proceed only on 204 and apply a caller deadline. The handler discards bodies. `control-plane` provides management routes through `controlApi`, which requires an authorized storage backend.
- Select `storage-redis`, `storage-postgres` or `storage-dynamodb` for host-owned clients. `testing` and `cli` support development workflows. Keep test dependencies outside production startup.
