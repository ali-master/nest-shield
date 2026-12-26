# NestShield roadmap

The numbers are stable feature IDs. A checked box means the implementation, tests and documentation are in the repository. Release status is tracked separately. Each numbered release targets a separate npm publication of `@usex/nest-shield`. Versions marked unreleased await publication.

## Delivery order

The first fifteen priorities guide work across releases. Related changes share a release so they can be tested together.

| Rank | Feature IDs | Priority |
| --- | --- | --- |
| 1 | 01 | Weighted rate limiting |
| 2 | 31 | Shadow mode |
| 3 | 35 | Decision explanation |
| 4 | 02 | Multi-dimensional rate limiting |
| 5 | 11 | Bulkhead isolation |
| 6 | 12, 13 | Retry policies and budgets |
| 7 | 41 | OpenTelemetry |
| 8 | 21 | Idempotency protection |
| 9 | 51 | GraphQL |
| 10 | 52 | WebSocket |
| 11 | 82 | Protection coverage |
| 12 | 61 | Swagger |
| 13 | 03, 63, 70 | Tenant quotas and isolation |
| 14 | 16 | Request coalescing |
| 15 | 71, 72 | AI token and cost limits |

## 1.1.0 · Rate-limit decisions · Unreleased

- [x] 01. **Weighted rate limiting** — Charge a fixed or calculated point cost and refund the original cost on qualifying responses.
- [x] 31. **Shadow mode** — Evaluate a separate rate-limit counter without enforcing its quota or sending its headers.
- [x] 35. **Decision explanation** — Report the rate-limit outcome, reason, point totals and timing to server-side observers.

See the [rate limiting guide](docs/features/rate-limiting.md) for examples and migration details. These features apply to the rate limiter. Other protection mechanisms retain their existing behavior.

## 1.2.0 · Resource isolation and recovery · Unreleased

See the [resilience guide](docs/features/resilience.md) for provider examples and operational limits.

- [x] 11. **Bulkhead isolation** — Reserve separate concurrency and queue capacity for each dependency.
- [x] 12. **Retry policy** — Retry eligible operations with bounded exponential backoff and jitter.
- [x] 13. **Retry budget** — Cap additional attempts during sustained failures.
- [x] 14. **Timeout and cancellation** — Propagate deadlines through AbortSignal to cooperating operations.
- [x] 16. **Request coalescing** — Share one in-flight operation across equivalent, authorized reads.

## 1.3.0 · Observability and API documentation · Unreleased

See the [integration guide](docs/features/observability.md) for setup and verification.

- [x] 41. **OpenTelemetry integration** — Connect protection decisions to spans and OTLP export.
- [x] 42. **Grafana dashboard templates** — Provide dashboards for quota usage, rejection rates and recovery.
- [x] 43. **Protection audit log** — Record redacted decisions and policy changes with retention controls.
- [x] 61. **Swagger integration** — Document applicable quota headers and 429 and 503 responses.
- [x] 82. **Protection coverage report** — Identify unprotected routes and explicit bypasses.

## 1.4.0 · NestJS transports · Unreleased

See the [integration guide](docs/features/transports.md) for setup and limitations.

- [x] 51. **GraphQL protection** — Limit operation depth, complexity and resolver usage.
- [x] 52. **WebSocket protection** — Limit connections, messages and events per identity.
- [x] 53. **gRPC protection** — Apply policies to unary calls and streams.

## 1.5.0 · Tenant quotas and metering · Unreleased

See the [integration guide](docs/features/quotas.md) for setup and limitations.

- [x] 02. **Multi-dimensional rate limiting** — Evaluate simultaneous IP, user, tenant and API key limits.
- [x] 03. **Hierarchical quotas** — Apply organization, team and user budgets together.
- [x] 63. **Subscription-based quotas** — Assign limits by plan.
- [x] 64. **Usage metering** — Record attributable API usage.
- [x] 65. **Credit-based consumption** — Deduct credits by operation cost.
- [x] 66. **Calendar quotas** — Support daily, weekly and monthly reset boundaries.
- [x] 67. **Quota rollover** — Carry eligible unused credits into the next period.
- [x] 68. **Overage policies** — Define what happens when included usage runs out.
- [x] 69. **Usage webhooks** — Notify applications at configured usage thresholds.
- [x] 70. **Tenant isolation** — Prevent one tenant from consuming another tenant's reserved capacity.

## 1.6.0 · Policy management · Unreleased

See the [integration guide](docs/features/policies.md) for setup and limitations.

- [x] 32. **Policy versioning** — Review revisions and restore previous policies.
- [x] 33. **Canary policies** — Evaluate changes on a stable percentage of identities.
- [x] 34. **Policy simulator** — Compare proposed and current outcomes before activation.
- [x] 36. **Policy conflict detection** — Flag conflicting rules before activation.
- [x] 37. **Policy inheritance** — Define how module, controller and method rules compose.
- [x] 38. **Remote configuration** — Validate external policy updates and preserve the last valid configuration.
- [x] 39. **Temporary overrides** — Expire exceptional rules automatically.
- [x] 40. **Policy as code** — Validate JSON and YAML policies and define a rate limiting DSL.

## 1.7.0 · AI workloads · Unreleased

See the [integration guide](docs/features/ai.md) for setup and limitations.

- [x] 71. **Token-based rate limiting** — Meter model input and output tokens.
- [x] 72. **LLM cost budgets** — Enforce per-user and per-tenant spending limits.
- [x] 73. **Model-based policies** — Select quotas and rules by model.
- [x] 74. **Streaming token control** — Track consumption and stop eligible streams at their limit.
- [x] 75. **Provider failover** — Retry eligible requests with approved fallback providers.
- [x] 76. **Vercel AI SDK integration** — Connect model calls and usage reports to NestShield.
- [x] 77. **Agent execution budgets** — Bound tool calls, steps and elapsed time.
- [x] 78. **MCP protection** — Apply quotas and concurrency limits to tool calls.

## 2.0.0 · Modular architecture and management dashboard · Unreleased

See the [integration guide](docs/features/studio.md) for setup and limitations.

- [x] 89. **Policy visualizer** — Show evaluation order and outcomes in a real-time dashboard with a visual configuration editor.
- [x] 90. **Standalone core** — Separate framework-independent protection logic from NestJS adapters.

## Priorities after 2.0.0

See the [verification results and commit pairs](docs/release-verification-2.x.md) for all 46 features.

Release order and the order within each release give the implementation priority. IDs stay stable. Start with protections for irreversible operations and untrusted input. Build shared capacity controls before the integrations that consume them. Use the resulting signals and policy contracts for operational and developer tools.

## 2.1.0 · Request integrity and abuse prevention · Unreleased

See the [integration guide](docs/features/abuse.md).

Protect consequential operations and bound untrusted inputs before applying behavioral controls.

- [x] 21. **Idempotency protection** — Coordinate duplicate operations and reuse eligible results.
- [x] 28. **Request size protection** — Bound payload size and nesting depth.
- [x] 22. **Replay protection** — Reject stale or reused signed requests.
- [x] 29. **Webhook protection** — Validate signatures, timestamps and event uniqueness.
- [x] 24. **Brute force protection** — Limit failed login attempts by account and source.
- [x] 26. **Progressive penalties** — Increase temporary restrictions after repeated violations.
- [x] 25. **IP reputation** — Assess prior behavior for a source address.
- [x] 23. **Bot detection** — Identify suspicious automated traffic patterns.
- [x] 30. **Risk-based protection** — Choose the protection level using request risk signals.
- [x] 27. **Adaptive CAPTCHA** — Request a challenge when risk warrants it.

## 2.2.0 · Traffic shaping and admission · Unreleased

See the [integration guide](docs/features/traffic.md).

Reserve capacity fairly before tuning budgets, byte limits and routing policies.

- [x] 07. **Concurrency limiting** — Cap simultaneous requests per identity or service.
- [x] 06. **Fair queuing** — Distribute processing slots fairly across clients.
- [x] 20. **Backpressure management** — Match incoming work to consumer capacity.
- [x] 05. **Burst control** — Allow brief traffic spikes within a separate burst allowance.
- [x] 04. **Dynamic rate limiting** — Adapt point budgets to measured capacity.
- [x] 08. **Scheduled policies** — Activate rules by time of day or weekday.
- [x] 09. **Bandwidth limiting** — Meter upload and download volume.
- [x] 10. **Geo-based policies** — Select rules by country, region or ASN.

## 2.3.0 · Dependency resilience and HTTP clients · Unreleased

See the [integration guide](docs/features/dependencies.md).

Use dependency health to shed optional work, serve stale reads and control outbound calls and long-lived responses.

- [x] 19. **Dependency health tracking** — Track service health and its downstream impact.
- [x] 17. **Graceful degradation** — Disable lower-priority features progressively under load.
- [x] 18. **Stale fallback** — Serve an eligible cached response while a dependency is unavailable.
- [x] 15. **Request hedging** — Send bounded parallel attempts for slow, safe reads.
- [x] 57. **Fetch** — Protect native outbound fetch requests.
- [x] 56. **Axios** — Protect outgoing NestJS HttpService requests.
- [x] 62. **Server-sent events** — Bound concurrent streams and connection lifetime.
- [x] 60. **NestJS Terminus** — Expose a NestShield health indicator.

## 2.4.0 · Messaging and database capacity · Unreleased

See the [integration guide](docs/features/workers.md).

Protect message handlers, workers, queries and connections with the shared admission controls.

- [x] 54. **NestJS microservices** — Cover Kafka, RabbitMQ, NATS and TCP handlers.
- [x] 55. **BullMQ** — Limit worker concurrency and job consumption.
- [x] 58. **Prisma** — Limit query concurrency and duration.
- [x] 59. **TypeORM** — Protect connection pool capacity.

## 2.5.0 · Operational insights · Unreleased

See the [integration guide](docs/features/operations.md).

Measure reliability, inspect decisions, investigate correlated failures and estimate future capacity and avoided costs.

- [x] 44. **SLO and error budgets** — Adjust protection as reliability budgets are depleted.
- [x] 45. **Traffic heatmap** — Compare load across routes over time.
- [x] 47. **Live request inspector** — Inspect redacted protection decisions in real time.
- [x] 50. **Alert correlation** — Group related alerts and suppress duplicates.
- [x] 46. **Root cause analysis** — Correlate failures and identify likely contributing factors.
- [x] 48. **Capacity forecasting** — Estimate when capacity will run out.
- [x] 49. **Cost analytics** — Estimate resource use and costs avoided by protection.

## 2.6.0 · Testing, setup and migration · Unreleased

See the [integration guide](docs/features/tooling.md).

Make policies reproducible under test, then automate diagnosis, installation, linting and migration.

- [x] 83. **Policy testing kit** — Provide deterministic clocks and traffic fixtures.
- [x] 84. **Chaos engineering** — Simulate controlled dependency failures in tests.
- [x] 85. **Traffic replay** — Evaluate sanitized request traces against proposed policies.
- [x] 86. **Benchmark suite** — Measure overhead by protection mechanism.
- [x] 81. **Shield Doctor** — Diagnose configuration and integration issues.
- [x] 79. **NestShield CLI** — Generate configuration and inspect projects.
- [x] 80. **NestJS schematics** — Support setup through nest add.
- [x] 87. **ESLint plugin** — Detect incorrect decorator usage.
- [x] 88. **Migration assistant** — Help migrate from @nestjs/throttler.

The previous roadmap also tracked advanced ML anomaly detection, Terraform modules and multi-cloud deployment. These remain separate workstreams outside the 90 feature IDs.

## Release process

For each version, update the feature checklist and release notes, run the project checks in [.release-it.json](.release-it.json), exercise Redis and Memcached, and inspect the npm tarball. Publication is a separate step. The existing release workflow bumps the npm version, updates the lockfile, tags and pushes the release, creates a GitHub release and publishes to npm. Confirm the published package version before marking a release as published.
