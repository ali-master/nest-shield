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
