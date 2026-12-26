# Observability and API documentation

## OpenTelemetry traces

Pass a tracer to `global.tracer` in `ShieldModule.forRoot` or `forRootAsync`. Without it the guard does no tracing. If the application has already registered a provider, use `trace.getTracer("@usex/nest-shield")` from `@opentelemetry/api`. The current OpenTelemetry context supplies the parent span. Configure HTTP instrumentation and context propagation in the application if distributed tracing is required.

For a standalone OTLP/HTTP pipeline, install the following compatible SDK versions in the application.

```sh
npm install @opentelemetry/api@1.10.0 @opentelemetry/sdk-trace@3.2.0 @opentelemetry/exporter-trace-otlp-http@0.303.0
```

```ts
import { TracerProvider, BatchSpanProcessor } from "@opentelemetry/sdk-trace";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { ShieldModule } from "@usex/nest-shield";

export const provider = new TracerProvider({
  spanProcessors: [
    new BatchSpanProcessor({
      exporter: new OTLPTraceExporter({ url: "http://127.0.0.1:4318/v1/traces" }),
    }),
  ],
});

export const protection = ShieldModule.forRoot({
  global: { enabled: true, tracer: provider.getTracer("@usex/nest-shield") },
});
```

Import `protection` in the root module. Use a trusted collector endpoint, supply exporter credentials outside source control and call `await provider.shutdown()` once during application shutdown. The host owns the SDK, exporter, sampling and shutdown. NestShield does not register a global provider.

Each HTTP admission check emits one `nestshield.guard` span. Its duration ends when the guard returns or throws. It excludes later controller execution, circuit fallback and the final HTTP response.

| Attribute | Meaning |
| --- | --- |
| `nestshield.handler` | Controller and method name, independent of path parameters |
| `nestshield.outcome` | `allowed`, `rejected`, `bypassed` or `disconnected` |
| `nestshield.reason` | `guard` for a general decision, `shadow` for a simulated rejection, or the rejecting protection |
| `nestshield.rejection.status` | HTTP status when the guard throws. Statuses of 500 and above mark the span as an error. |

NestShield omits raw paths, query strings, IP addresses, request headers, bodies, exception messages and counter keys. Other instrumentation in the same trace has its own data policy. Tracer failures leave admission results unchanged.

## Grafana dashboards

Import [Quotas and rejections](../../dashboards/nestshield-traffic.json) and [Circuit breaker recovery](../../dashboards/nestshield-recovery.json) from the repository or the installed package's `dashboards` directory. Each dashboard has a Prometheus data source selector and a job filter. Importing the templates does not create a data source or expose an endpoint.

1. Enable `metrics: { enabled: true, type: "prometheus" }` in `ShieldModule.forRoot`. Keep the default `nest_shield` prefix or replace it in the dashboard queries.
2. Serve `MetricsService.exportPrometheus()` as plain text on an authenticated internal endpoint. The following example assumes the application restricts this route to its scraper.
3. Configure the Prometheus job to scrape that endpoint. In Grafana, import each JSON file, choose the Prometheus data source and select the scrape job. Allow at least two samples per time series for rates.

```ts
import { Controller, Get, Header } from "@nestjs/common";
import { MetricsService } from "@usex/nest-shield";

@Controller("internal")
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Get("metrics")
  @Header("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
  scrape() {
    return this.metrics.exportPrometheus();
  }
}
```

The traffic dashboard shows gross points per second for admitted enforced quotas, before any response refunds. It compares simulated quota violations with enforced rejections. The guard ratio divides rejected checks by allowed plus rejected checks. Bypasses do not increment those counters. Use the job filter when jobs have overlapping route names.

The recovery dashboard shows state transitions per rolling Grafana rate interval, successful calls, failures and open-circuit rejections by breaker key. A closed transition includes a manual close. Each counter starts on its first event. A missing series can mean no events have occurred. Use stable breaker keys and keep sensitive data out of metric labels.

## Protection audit log

Enable the log explicitly in the root module. Inject `ShieldAuditService` where authorized operators need a snapshot. The library registers no public audit endpoint.

```ts
import { Injectable } from "@nestjs/common";
import { ShieldAuditService, ShieldModule } from "@usex/nest-shield";

export const protection = ShieldModule.forRoot({
  global: { enabled: true, audit: { maxEntries: 500, retentionMs: 900_000 } },
});

@Injectable()
export class AuditReader {
  constructor(private readonly audit: ShieldAuditService) {}

  recentRejections() {
    return this.audit.snapshot().filter(
      (event) => event.kind === "decision" && event.outcome === "rejected",
    );
  }
}
```

Omit `global.audit` to disable collection. An empty object enables the defaults of 1,000 records and one hour. Both limits must be positive safe integers. The oldest entry expires first when either limit is reached. Snapshots return copies in chronological order. Each record has a Unix timestamp in milliseconds.

- A `decision` contains the handler, outcome, reason and optional rejection status described in the tracing section. Bypasses are included. Tracing is optional.
- A `policy` contains the configuration category, action and an internal record ID. Unknown ID formats become `[redacted]`. No configuration payload is copied. The monitoring module's `ConfigurationService` produces these events on stored changes, including imports. Changes to stored records do not automatically replace the guard's startup configuration.
- The history belongs to one Nest application instance, expires in memory and clears on shutdown. It provides operational visibility only. For durable or cross-replica audit requirements, use a protected external recording system. Restrict access to snapshots and review independent application logs separately.
