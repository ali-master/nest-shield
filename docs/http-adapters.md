# Express and Fastify

NestShield supports NestJS 10 with Express 4 / Fastify 4, and NestJS 11–12 with Express 5 / Fastify 5, on Node.js 22.18+, 24.11+ or 26. Bun 1.4.3+ is optional. Install the Nest HTTP platform used by your application. The HTTP platform is owned by the host application; NestShield does not declare either platform as a dependency or peer. Installing the library does not install a second HTTP platform.

## Shared protection configuration

Use the same module configuration and route decorators with either platform:

```typescript
import { Module } from '@nestjs/common';
import { ShieldModule } from '@usex/nest-shield';

@Module({
  imports: [
    ShieldModule.forRoot({
      // This is the default; it can be omitted.
      adapters: { type: 'auto' },
      rateLimit: { enabled: true, points: 100, duration: 60 },
    }),
  ],
})
export class AppModule {}
```

NestShield reads the active platform from Nest's `HttpAdapterHost`. Do not register `ShieldGuard` a second time. An explicit `adapters.type` that conflicts with the host platform fails during startup; use `auto` when switching platforms. Custom adapters remain supported through `adapters.customAdapter`.

## Express

```bash
npm install @usex/nest-shield @nestjs/platform-express@10
```

```typescript
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.enableShutdownHooks();
await app.listen(3000, '127.0.0.1');
```

## Fastify

```bash
npm install @usex/nest-shield @nestjs/platform-fastify@10
```

```typescript
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
app.enableShutdownHooks();
await app.listen(3000, '127.0.0.1');
```

Compile both examples with TypeScript and run `node dist/main.js`; `bun dist/main.js` is also supported. Match the platform major to your Nest application and install the [companion peers](compatibility.md#nest-companion-packages). Use the decorator and compiler settings in the [compatibility guide](compatibility.md). Set the listening address to `0.0.0.0` when appropriate inside a container.

## Requests, replies and reverse proxies

- Rate limits, throttling, circuit fallbacks, overload queues, response headers, SSE and monitoring use the same Shield configuration on both platforms. JSON POST bodies, query strings and route parameters are covered by HTTP regression tests.
- Client IP, protocol and host follow the HTTP server's proxy trust configuration. For a reverse proxy on the same machine, Express can use `app.set('trust proxy', 'loopback')`; Fastify can use `new FastifyAdapter({ trustProxy: '127.0.0.1' })`. In deployment, configure your actual proxy addresses or subnets. Arbitrary forwarded headers cannot override Shield's identity or URL helpers when proxy trust is disabled.
- Adapter cookie helpers preserve cookies parsed by the application's middleware/plugin. Without a parser, both adapters read unsigned cookies consistently, preserve empty values and `=` characters, and tolerate malformed percent encoding. These values are untrusted client input, not authentication.
- Shield's exported adapter types describe only the fields it consumes. They do not import the other framework's declarations. When directly using an adapter helper, `getRequest<YourRequestType>(context)` and `getResponse<YourReplyType>(context)` retain access to your native framework API.
- Application code using `@Res()` or platform-specific middleware still needs its native Express/Fastify API. File-upload, session and signed-cookie plugins remain the application's responsibility; Express middleware does not automatically become a Fastify plugin. See [Nest's platform guide](https://docs.nestjs.com/techniques/performance) and [HTTP adapter documentation](https://docs.nestjs.com/faq/http-adapter).
- If your application serves Swagger UI on Fastify, install `@fastify/static` as [required by Nest Swagger](https://docs.nestjs.com/openapi/introduction). The playground includes this dependency.

## Run both variants locally

```bash
npm run build:all
HTTP_ADAPTER=express npm start --workspace playground
# Stop the first process before starting the other on the same port.
HTTP_ADAPTER=fastify npm start --workspace playground
npm run test:e2e
npm run test:package
```

Use `@fastify/static@7` for NestJS 10. For NestJS 11 and 12, choose a Fastify 5 plugin version accepted by both the HTTP adapter and Swagger. The NestJS 12 playground uses `@fastify/static@10.1.12`.

The playground defaults to Express and rejects an invalid `HTTP_ADAPTER` value. The package test creates six isolated consumers across NestJS 10, 11 and 12, checks their TypeScript source, imports every public entrypoint, starts Nest and monitoring, and verifies quota enforcement and native response handling. It also asserts that the unused HTTP platform cannot be resolved.
