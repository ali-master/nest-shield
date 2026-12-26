# Runtime, installation and HTTP adapters

## Compatibility contract

The current manifest supports NestJS **10, 11 and 12**, with Node.js `^22.18.0 || ^24.11.0 || ^26.0.0`. Do not translate this into unrestricted Node >=22 or future Nest majors. Bun is optional; npm, builds, tests and runtime do not require it. The development workspace uses NestJS 12. Match the application's existing major.

Read the target application's package.json before selecting peers. Keep `@nestjs/common`, `core`, `websockets`, `platform-socket.io`, and the chosen HTTP platform on the same Nest major. The library requires event-emitter, schedule, swagger, reflect-metadata and rxjs peers too: monitoring being optional does not make their static imports optional installation dependencies.

Known compatible companion majors (check the installed manifest before changing versions):

| Nest | event-emitter | schedule | swagger | HTTP platform |
| --- | --- | --- | --- | --- |
| 10 | 3 | 6 | 8 | Nest platform 10: Express 4 or Fastify 4 |
| 11 | 3 or 12 | 6 or 12 | 11 | Nest platform 11: Express 5 or Fastify 5 |
| 12 | 12 | 12 | 12 | Nest platform 12: Express 5 or Fastify 5 |

Example for an existing Nest 10 application with common/core and one HTTP platform already installed:

```bash
npm install @usex/nest-shield@3.0.0 @nestjs/event-emitter@3 @nestjs/schedule@6 @nestjs/swagger@8 @nestjs/websockets@10 @nestjs/platform-socket.io@10 reflect-metadata rxjs
```

Install **one** of platform-express/platform-fastify matching the host major. Neither is a Shield dependency or peer; an Express consumer does not need Fastify types. Avoid `--force` and `--legacy-peer-deps`. Swagger 12 currently declares TypeScript 5/6 peers; its tested consumer uses TypeScript 6, while the workspace uses TypeScript 7. Treat the manifest as a version-specific contract, not a directive to upgrade consumers to Nest 12.

## Compilation and exports

Native ESM is emitted with `.js` relative imports. Use NodeNext module/resolution, `experimentalDecorators`, `emitDecoratorMetadata`, Node types and compiled JavaScript. `skipLibCheck: true` matches repository consumer checks; it does not validate third-party declaration internals. Supported Node releases also load the package through `require(esm)`.

Public entrypoints are the root and `/core`, `/decorators`, `/services`, `/metrics`, `/metrics/aggregators`, `/anomaly-detection`, `/storage`, `/interfaces`, `/adapters`, `/interceptors`, `/guards`, `/monitoring`, `/standalone`, `/eslint` and `/package.json`. Import through these exports, never through `dist/*` or arbitrary source paths.

- Root: ShieldModule, decorators, basic services, interfaces, monitoring modules, adapters/storage, exceptions, DI_TOKENS, AnomalyDetectionModule and anomaly data types.
- `/core`: injection helpers (`InjectRateLimit`, `InjectMetricsCollector`, etc.), constants, tokens, provider factories. Helpers are **not** root exports. A helper's existence does not prove its token is provided by the selected module.
- `/metrics` and `/metrics/aggregators`: the metrics subsystem.
- `/anomaly-detection`: advanced anomaly classes, registry/factory and types. Root `AnomalyDetectionService` is a different, basic service.

## Bootstrap either platform

The module/decorators stay identical. In an application with `AppModule` in `app.module.ts`:

```typescript
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.enableShutdownHooks();
await app.listen(3000, '127.0.0.1');
```

Fastify alternative, in a separate entrypoint:

```typescript
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';

const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
app.enableShutdownHooks();
await app.listen(3000, '127.0.0.1');
```

`adapters.type: 'auto'` uses Nest's HttpAdapterHost. Explicit `express`/`fastify` mismatches fail at boot when global protection is enabled. A custom adapter implements `IHttpAdapter` and is supplied as `{ type: 'custom', customAdapter }`; test its request extraction, headers and response handling.

## Host responsibilities

- Trust proxy addresses/subnets you actually control. For a same-host proxy, Express can use `app.set('trust proxy', 'loopback')`; Fastify can use `new FastifyAdapter({ trustProxy: '127.0.0.1' })`. Avoid universally trusting user-supplied forwarding headers.
- Authentication must populate `request.user.id` **before** Shield reads identity. A route guard that executes after the global Shield guard cannot retroactively change its key. Verify ordering with requests, or enforce a trusted identity earlier in the pipeline.
- Native `@Res()`, sessions, file uploads and signed cookies remain platform-specific. Shield's cookie fallback reads unsigned values and tolerates malformed encoding; it is not signature verification.
- Fastify Swagger UI requires a compatible `@fastify/static` plugin (major 7 for Fastify 4; choose a Fastify 5-compatible version for Nest 11/12).
- SSE bypasses the circuit interceptor to preserve streaming; quotas and admission still apply. Circuit timeouts do not cancel arbitrary side effects: downstream calls need explicit deadlines/cancellation.
- Container listeners generally need `0.0.0.0`; the playground defaults to loopback for local use.

## Repository checks

Use `npm ci`, `npm run build:all`, `npm run typecheck:all`, `npm run lint:all`, `npm test` for implementation changes. `npm run test:package` packs the library into six isolated Nest/platform consumers; `SHIELD_TEST_NEST=10,11` narrows it and `SHIELD_TEST_BUN=1` adds optional Bun execution. It checks public imports and actual HTTP behavior, not just workspace source compilation.

The playground uses `HTTP_ADAPTER=express|fastify` and `npm start --workspace playground`; build first. An invalid adapter value fails. Several showcase controllers are not registered: inspect AppModule before documenting an endpoint as reachable. Never run publish/release commands as verification.
