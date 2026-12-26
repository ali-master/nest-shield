import "reflect-metadata";

import { applyShieldSwagger } from "@usex/nest-shield";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import { AppModule } from "./app.module.js";
import { Logger } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

/** Runs the same protected API with the HTTP platform selected by the developer. */
async function bootstrap() {
  const adapter = process.env.HTTP_ADAPTER ?? "express";
  if (adapter !== "express" && adapter !== "fastify") {
    throw new Error("HTTP_ADAPTER must be express or fastify");
  }
  const app =
    adapter === "fastify"
      ? await NestFactory.create(AppModule, new FastifyAdapter())
      : await NestFactory.create(AppModule);

  // Enable CORS for testing
  app.enableCors();
  app.enableShutdownHooks();

  // Add global prefix
  app.setGlobalPrefix("api");

  // Setup Swagger documentation
  const config = new DocumentBuilder()
    .setTitle("NestShield Playground API")
    .setDescription(
      `
## About NestShield
NestShield is a comprehensive protection library for NestJS applications that provides:
- **Circuit Breaker** - Prevents cascade failures by stopping calls to failing services
- **Rate Limiting** - Controls request rate per time window
- **Throttling** - Limits request frequency with burst capacity
- **Overload Protection** - Manages system capacity and request queuing
- **Metrics Collection** - Collects and exports performance metrics
- **Anomaly Detection** - AI-powered anomaly detection with multiple detector types

## Usage
Each endpoint demonstrates different protection mechanisms. Try sending multiple rapid requests
to see the protection features in action. Monitor the responses to understand how each
protection type behaves under different load conditions.

## Rate Limiting vs Throttling
- **Rate Limiting**: Fixed window approach (e.g., 100 requests per minute)
- **Throttling**: Atomic fixed-window burst limit

## Circuit Breaker States
- **Closed**: Normal operation, requests pass through
- **Open**: Failing fast, requests are immediately rejected
- **Half-Open**: Testing if service has recovered

## Metrics
All endpoints collect metrics that can be viewed at /api/metrics endpoints.
`,
    )
    .setVersion("1.0")
    .addServer("http://localhost:3000", "Development server")
    .build();

  const document = applyShieldSwagger(app, SwaggerModule.createDocument(app, config));
  SwaggerModule.setup("docs", app, document, {
    customSiteTitle: "NestShield Playground API",
    customfavIcon: "/favicon.ico",
    explorer: false,
    jsonDocumentUrl: `api/docs/openapi.json`,
    yamlDocumentUrl: `api/docs/openapi.yaml`,
    swaggerOptions: {
      filter: true,
      tryItOutEnabled: true,
      displayOperationId: true,
      persistAuthorization: true,
      deepLinking: true,
      showExtensions: true,
      showCommonExtensions: true,
      apisSorter: false,
      tagsSorter: false,
      operationsSorter: false,
      requestSnippetsEnabled: true,
      requestSnippets: {
        generators: {
          curl_bash: {
            title: "cURL (bash)",
            syntax: "bash",
          },
        },
        defaultExpanded: false,
        languages: null,
      },
      withCredentials: true,
    },
  });

  const logger = new Logger("PlaygroundApp");

  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? "127.0.0.1";
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("Invalid PORT");
  await app.listen(port, host);

  logger.log(`NestShield Playground: ${await app.getUrl()}/api`);
  logger.log(`HTTP adapter: ${adapter}`);
  logger.log(`Swagger: ${await app.getUrl()}/docs`);
  logger.log("📊 Available endpoints:");
  logger.log("  - GET  /api/basic - Basic protected endpoint");
  logger.log("  - GET  /api/rate-limit/* - Rate limiting examples");
  logger.log("  - GET  /api/throttle/* - Throttling examples");
  logger.log("  - GET  /api/circuit-breaker/* - Circuit breaker examples");
  logger.log("  - GET  /api/overload/* - Overload protection examples");
  logger.log("  - GET  /api/metrics/* - Metrics collection examples");
  logger.log("  - GET  /api/anomaly-detection/* - Anomaly detection examples");
  logger.log("  - GET  /api/config/* - Configuration examples");
  logger.log("  - GET  /api/combined/* - Combined protection examples");
  logger.log("  - GET  /api/advanced/* - Advanced features");
}

void bootstrap().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
