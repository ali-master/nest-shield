# NestShield changelog

## [3.0.0](https://github.com/ali-master/nest-shield/releases/tag/3.0.0) — Modular architecture and control plane

Manage services and environments centrally, register typed extensions and coordinate capacity across regions.

### Added

- **Modular Package Architecture** — Separate installable npm packages while retaining the main package.
- **Official Plugin SDK** — Define contracts for adapters, detectors, policies and integrations.
- **Centralized Control Plane** — Manage multiple services and environments in a central dashboard.
- **Multi-Environment Management** — Promote policies across development, staging and production.
- **Multi-Region Protection** — Coordinate quotas and capacity across regions.

### Integration and compatibility

The module build creates independent engine, policy and plugin SDK archives from the same sources. This release installs the main package. Regional coordination requires one authoritative Redis backend. Cross-environment promotion stages a draft for separate review.

### Upgrade notes

The main @usex/nest-shield entry point and existing subpaths remain available. No mandatory API migration was identified for existing imports. Enable ShieldControlModule only behind verified authentication and assign separate read, edit, approve and publish grants.

### Verification

The source candidate passed 494 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/3.0.0/docs/features/platform.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.19.0...3.0.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/3.0.0)

## [2.19.0](https://github.com/ali-master/nest-shield/releases/tag/2.19.0) — Developer experience

Edit, compare and simulate policies from editors, pull requests and Policy Studio.

### Added

- **VS Code Extension** — Provide policy validation, completions and route guidance.
- **WebStorm Integration** — Support policies and decorators in JetBrains IDEs.
- **Policy Language Server** — Share policy editing features through LSP.
- **GitHub Action** — Check policy changes and simulate traffic in pull requests.
- **Interactive Policy Playground** — Create, compare and test policies in a browser.

### Integration and compatibility

The VS Code retry snippet uses the attempts option. Preview runs use fresh counters and leave live usage unchanged.

### Upgrade notes

Use the bundled editor resources or start nestshield-lsp --stdio for JSON and YAML. In pull requests use a trusted baseline and the locked workspace installation. The preview requires edit permission.

### Verification

The source candidate passed 489 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.19.0/docs/features/developer-tools.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.18.0...2.19.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.19.0)

## [2.18.0](https://github.com/ali-master/nest-shield/releases/tag/2.18.0) — Cloud native and Kubernetes

Reconcile namespaced protection policies into ConfigMaps and supply pressure signals for autoscalers.

### Added

- **Kubernetes Operator** — Reconcile protection policies in Kubernetes.
- **Custom Resource Definitions** — Declare policies as Kubernetes resources.
- **HPA Metrics Integration** — Expose metrics for horizontal pod autoscaling.
- **KEDA Integration** — Supply scaling signals for backlog and saturation.
- **Helm Chart** — Install and configure management components.

### Integration and compatibility

A live Kubernetes check corrected the structural period schema. The operator preserved foreign objects and updated its owned ConfigMap. HPA and KEDA manifests passed server-side dry runs.

### Upgrade notes

Install the structural CRD and build the operator image before deploying the chart. Set the image explicitly and choose one autoscaler per workload. Applications must reload policy changes.

### Verification

The source candidate passed 484 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.18.0/docs/features/kubernetes.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.17.0...2.18.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.18.0)

## [2.17.0](https://github.com/ali-master/nest-shield/releases/tag/2.17.0) — Adaptive intelligence

Learn recurring demand and use labeled feedback to adjust policy recommendations.

### Added

- **Automatic Baseline Learning** — Learn ordinary traffic patterns per route.
- **Seasonal Traffic Policies** — Adjust limits by hourly, daily and weekly patterns.
- **Automatic Policy Recommendations** — Suggest settings from observed demand.
- **Anomaly-Driven Protection** — Apply temporary protection when anomalies are detected.
- **Model Drift Detection** — Measure deterioration in detector accuracy.
- **Feedback-Based Tuning** — Adjust recommendations using operator feedback.

### Integration and compatibility

UTC calendar buckets isolate recurring demand. Temporary mitigation lowers admission limits until its expiry.

### Upgrade notes

Feed equal-length observations by route template. Define warm-up and capacity bounds, evaluate recommendations on held-out traffic and authorize production changes separately.

### Verification

The source candidate passed 479 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.17.0/docs/features/learning.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.16.0...2.17.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.17.0)

## [2.16.0](https://github.com/ali-master/nest-shield/releases/tag/2.16.0) — AI gateway and agent security

Apply common model budgets, route requests and constrain agent actions across providers.

### Added

- **Centralized AI Gateway** — Apply consistent policies to several model providers.
- **AI Request Routing** — Choose models by cost, capacity, latency and organization policy.
- **Semantic Cache** — Reuse eligible results inside authorization boundaries.
- **Prompt Privacy Filter** — Redact sensitive inputs before model calls.
- **Tool Permission Policies** — Authorize agent operations and tool arguments.
- **Agent Loop Detection** — Detect repeated tool sequences and bound loops.
- **AI Usage Reconciliation** — Compare metered and provider-reported usage.

### Integration and compatibility

Provider adapters enforce output limits. Prompt filtering and similarity matching are heuristic and require application-specific review.

### Upgrade notes

Register model adapters with approved budgets. Partition semantic cache entries by authenticated scope, validate tool arguments and reconcile provider receipts with stable IDs.

### Verification

The source candidate passed 473 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.16.0/docs/features/ai-gateway.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.15.0...2.16.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.16.0)

## [2.15.0](https://github.com/ali-master/nest-shield/releases/tag/2.15.0) — Event-driven architecture

Control broker intake, bound publication and isolate repeatedly failing events.

### Added

- **Kafka Consumer Lag Protection** — Adjust consumption using lag and available capacity.
- **RabbitMQ Adaptive Prefetch** — Adjust prefetch to worker health.
- **NATS JetStream Integration** — Control in-flight messages and acknowledgement timing.
- **Poison Message Handling** — Isolate repeatedly failing messages.
- **Queue Backlog Protection** — Bound pending work before enqueue.
- **Producer Rate Limiting** — Limit message publication to brokers.
- **Event Priority Scheduling** — Order events by priority and expiry.

### Integration and compatibility

Use stable message IDs and enforce hard queue capacities at the broker. The local scheduler keeps pending events in memory.

### Upgrade notes

Supply the broker clients, keep partition control outside paused consumers and acknowledge work only after successful processing or durable quarantine.

### Verification

The source candidate passed 466 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.15.0/docs/features/events.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.14.0...2.15.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.15.0)

## [2.14.0](https://github.com/ali-master/nest-shield/releases/tag/2.14.0) — Database protection

Bound connections and execution time across database clients, group similar queries and constrain transactions.

### Added

- **PostgreSQL Integration** — Protect pg operations and pool capacity.
- **MongoDB & Mongoose Integration** — Bound database concurrency and execution time.
- **Drizzle ORM Integration** — Apply policies to Drizzle query execution.
- **Sequelize Integration** — Protect Sequelize queries and transactions.
- **Query Fingerprinting** — Group similar queries without retaining sensitive values.
- **N+1 Query Detection** — Find repeated query patterns within a request.
- **Transaction Budget** — Limit transaction duration, operations and resource use.

### Integration and compatibility

The adapters were checked with PostgreSQL and MongoDB, including Drizzle, Sequelize and Mongoose. Driver-side deadlines still matter for work already running.

### Upgrade notes

Keep database drivers in the application. Share concurrency limits with pool capacity in mind and pass transaction failures through to the driver for rollback.

### Verification

The source candidate passed 459 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.14.0/docs/features/databases.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.13.0...2.14.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.14.0)

## [2.13.0](https://github.com/ali-master/nest-shield/releases/tag/2.13.0) — Advanced observability

Follow protection decisions across services, connect samples to traces and query a durable audit history.

### Added

- **OpenTelemetry Metrics** — Export decision and performance measurements.
- **OpenTelemetry Logs** — Emit structured logs correlated with traces.
- **Prometheus Exemplars** — Connect metric observations to sampled traces.
- **High-Cardinality Protection** — Bound distinct metric label combinations.
- **Distributed Request Timeline** — Show request paths across services.
- **Incident Timeline** — Order failures, policy changes and recovery events.
- **Persistent Audit Log** — Persist and search decision and change history.
- **Metric Exporter Health** — Track exporter failures, delays and dropped data.

### Integration and compatibility

Exporter health measures partial receipts and failures. Treat audit records as sensitive application data.

### Upgrade notes

Supply the host OpenTelemetry meter and logger. Use an exemplar-enabled histogram and restrict metric label names. Open a file-backed SQLite database for persistent audit events.

### Verification

The source candidate passed 452 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.13.0/docs/features/telemetry.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.12.0...2.13.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.13.0)

## [2.12.0](https://github.com/ali-master/nest-shield/releases/tag/2.12.0) — Enterprise policy management

Store immutable policy revisions, apply independent review and distribute approved changes to workers.

### Added

- **Persistent Policy Repository** — Store revisions in a persistent backend.
- **Policy Distribution** — Propagate active policy revisions across instances.
- **Policy Diff** — Describe changes between two policy revisions.
- **Approval Workflow** — Require independent approval before activation.
- **Policy RBAC** — Separate read, edit, approve and publish permissions.
- **Scheduled Policy Deployment** — Activate a specific revision at a scheduled time.
- **Automatic Policy Rollback** — Revert deployments when error thresholds are exceeded.
- **Configuration Drift Detection** — Find divergent active policies across services.

### Integration and compatibility

Generation checks reject stale deployments. Scheduled jobs require approval and a newer deployment supersedes an older pending job.

### Upgrade notes

Use a persistent Redis namespace and authenticate writers, reviewers and publishers. Poll the active generation and install changes synchronously. Preserve old revisions for recovery.

### Verification

The source candidate passed 444 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.12.0/docs/features/policy-operations.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.11.0...2.12.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.12.0)

## [2.11.0](https://github.com/ali-master/nest-shield/releases/tag/2.11.0) — API security

Enforce request contracts and resource limits before expensive processing and extend identity and outbound controls.

### Added

- **Request Schema Enforcement** — Enforce application-defined input contracts.
- **Content-Type Enforcement** — Check declared media types and payload compatibility.
- **Multipart Upload Protection** — Limit files, fields, file bytes and total upload size.
- **Decompression Protection** — Bound inflated bytes and compression ratios.
- **Sensitive Data Redaction** — Remove secrets from logs, traces and reports.
- **API Key Lifecycle Hooks** — Consult identity providers for expiry, revocation and rotation.
- **Session Concurrency Control** — Limit active sessions per user.
- **Outbound Request Policies** — Restrict outbound destinations, protocols and redirects.

### Integration and compatibility

The payload helpers require explicit integration with the parser. Origin checks still require network-level egress controls.

### Upgrade notes

Enforce wire limits before parsing, use ShieldSchemaPipe for validated Nest inputs and connect key checks to a trusted verifier. Outbound destinations must use approved HTTPS origins.

### Verification

The source candidate passed 436 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.11.0/docs/features/api-security.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.10.0...2.11.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.11.0)

## [2.10.0](https://github.com/ali-master/nest-shield/releases/tag/2.10.0) — Advanced resilience

Adjust capacity under load, carry deadlines downstream and restore traffic gradually after failures.

### Added

- **Adaptive Concurrency** — Adjust active capacity from observed latency.
- **Gradient-Based Limiting** — Detect saturation from changes in response time.
- **Deadline Propagation** — Carry remaining request deadlines across service boundaries.
- **Retry-After Awareness** — Respect upstream retry delays.
- **Retry Storm Prevention** — Detect and reduce cascading retries across callers.
- **Fallback Chains** — Try ordered alternatives on eligible failures.
- **Circuit Breaker Recovery Ramp** — Restore traffic gradually after recovery.
- **Dependency-Aware Load Shedding** — Shed requests selectively by required dependency health.

### Integration and compatibility

Only retry eligible operations. Backoff honors upstream delays within the configured maximum wait.

### Upgrade notes

Use a shared retry budget per dependency and start a retry chain at request entry. Pass the deadline signal to downstream clients and select only safe fallback operations.

### Verification

The source candidate passed 428 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.10.0/docs/features/recovery.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.9.0...2.10.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.10.0)

## [2.9.0](https://github.com/ali-master/nest-shield/releases/tag/2.9.0) — Reliable delivery and persistence

Keep a durable usage history and deliver events with replay, reconciliation and recovery controls.

### Added

- **Persistent Usage Ledger** — Store account and organization usage durably.
- **Transactional Outbox** — Record outgoing events in the same transaction as usage.
- **Reliable Webhook Delivery** — Retry failed deliveries with bounded backoff.
- **Signed Outbound Webhooks** — Authenticate outgoing events and support key rotation.
- **Dead Letter Queue** — Retain failed deliveries for review and replay.
- **Event Deduplication** — Prevent duplicate usage processing.
- **Usage Reconciliation** — Compare recorded and settled amounts and apply corrections.
- **State Snapshot & Restore** — Export and restore validated service state.

### Integration and compatibility

The serialized snapshot now has an explicit public type. Webhook delivery is at least once, so receivers should deduplicate by event ID.

### Upgrade notes

Provide an application-owned SQLite connection. Use UsageOutbox for atomic recording, configure an independent delivery worker and rotate signing keys with an overlap period.

### Verification

The source candidate passed 420 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.9.0/docs/features/delivery.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.8.0...2.9.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.9.0)

## [2.8.0](https://github.com/ali-master/nest-shield/releases/tag/2.8.0) — Advanced rate limiting

Choose an admission algorithm per workload and charge according to actual response characteristics.

### Added

- **Sliding Window Log** — Enforce an exact rolling window.
- **Sliding Window Counter** — Approximate a rolling window with bounded counter storage.
- **Token Bucket** — Allow bursts with configurable replenishment.
- **Leaky Bucket** — Pace outgoing work at a fixed rate.
- **GCRA Algorithm** — Control request spacing with a theoretical arrival time.
- **Composite Rate Limiting** — Combine multiple algorithms for one endpoint.
- **Response-Based Charging** — Calculate cost from response status, size or duration.
- **Quota Borrowing** — Lend unused tenant allowances within configured limits.

### Integration and compatibility

The new algorithms hold local state. Their counters are independent of the distributed ledger.

### Upgrade notes

Keep a limiter instance per policy. Use the exact log for strict rolling windows and a bounded counter for lower memory use. Configure borrowing ceilings before sharing spare capacity.

### Verification

The source candidate passed 412 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.8.0/docs/features/algorithms.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.7.0...2.8.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.8.0)

## [2.7.0](https://github.com/ali-master/nest-shield/releases/tag/2.7.0) — Distributed protection

Coordinate admission, capacity and retry decisions across application replicas with a shared Redis backend.

### Added

- **Distributed Quota Ledger** — Reserve multidimensional quotas atomically across Redis clients.
- **Distributed Concurrency Limiter** — Bound simultaneous operations across replicas.
- **Distributed Circuit Breaker** — Share breaker state and coordinate half-open probes.
- **Distributed Idempotency** — Coordinate duplicate operations across servers.
- **Distributed Replay Protection** — Consume signed nonces once across replicas.
- **Distributed Retry Budget** — Share a service-wide retry allowance.
- **Distributed AI Budget** — Reserve and settle token and cost budgets across workers.
- **Distributed Lease Management** — Provide expiring leases with renewal and fencing tokens.
- **Redis Cluster & Sentinel Support** — Route distributed operations through Cluster and Sentinel during failover.
- **Storage Failure Policies** — Select fail-open, fail-closed or emergency capacity per policy.

### Integration and compatibility

The topology checks exercised Redis Cluster routing and Sentinel promotion. Fencing requires downstream enforcement.

### Upgrade notes

Use one RedisState namespace per service and configure the same policies on every worker. Choose failure behavior explicitly and propagate cancellation for leased work. The previous in-process controls remain available.

### Verification

The source candidate passed 404 tests and 12 Nest application checks across Express and Fastify on Node and Bun.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.7.0/docs/features/distributed.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.6.0...2.7.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.7.0)

## [2.6.0](https://github.com/ali-master/nest-shield/releases/tag/2.6.0) — Testing, setup and migration

Generate and diagnose policies, exercise changes against deterministic traffic, and plan migrations from NestJS Throttler.

### Added

- **Policy testing kit** — Provide deterministic clocks and traffic fixtures.
- **Chaos engineering** — Simulate controlled dependency failures in tests.
- **Traffic replay** — Evaluate sanitized request traces against proposed policies.
- **Benchmark suite** — Measure overhead by protection mechanism.
- **Shield Doctor** — Diagnose configuration and integration issues.
- **NestShield CLI** — Generate configuration and inspect projects.
- **NestJS schematics** — Support setup through nest add.
- **ESLint plugin** — Detect incorrect decorator usage.
- **Migration assistant** — Help migrate from @nestjs/throttler.

### Upgrade notes

Run `npx nestshield init`, `npx nestshield inspect` and `npx nestshield doctor` in the project directory. The Nest schematic starts with global protection disabled. Review migration suggestions manually, especially skip rules and TTL units. Replay accepts anonymous numeric identifiers only.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.6.0/docs/features/tooling.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.5.0...2.6.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.6.0)

## [2.5.0](https://github.com/ali-master/nest-shield/releases/tag/2.5.0) — Operational insights

Adjust quotas as the error budget shrinks and inspect redacted decisions as they happen. Relate alerts to dependency failures and estimate future capacity.

### Added

- **SLO and error budgets** — Adjust protection as reliability budgets are depleted.
- **Traffic heatmap** — Compare load across routes over time.
- **Live request inspector** — Inspect redacted protection decisions in real time.
- **Alert correlation** — Group related alerts and suppress duplicates.
- **Root cause analysis** — Correlate failures and identify likely contributing factors.
- **Capacity forecasting** — Estimate when capacity will run out.
- **Cost analytics** — Estimate resource use and costs avoided by protection.

### Upgrade notes

Use stable route names and protect operational views. Supply consistent measurement windows and cost units. Validate candidate causes against traces, and treat forecasts and avoided costs as estimates.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.5.0/docs/features/operations.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.4.0...2.5.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.5.0)

## [2.4.0](https://github.com/ali-master/nest-shield/releases/tag/2.4.0) — Messaging and database capacity

Apply capacity limits to message handlers, background job consumption, database queries and checked-out connections.

### Added

- **NestJS microservices** — Cover Kafka, RabbitMQ, NATS and TCP handlers.
- **BullMQ** — Limit worker concurrency and job consumption.
- **Prisma** — Limit query concurrency and duration.
- **TypeORM** — Protect connection pool capacity.

### Upgrade notes

Use one pool per constrained resource. Coordinate acknowledgements and retries in the broker. Keep the same BullMQ limiter across consumers. A caller timeout can leave a query running, so also configure database-side deadlines.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.4.0/docs/features/workers.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.3.0...2.4.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.4.0)

## [2.3.0](https://github.com/ali-master/nest-shield/releases/tag/2.3.0) — Dependency resilience and HTTP clients

Track dependency failures and choose when to degrade optional work, serve a cached result or race a second read. Bound HTTP calls and long-lived event streams.

### Added

- **Dependency health tracking** — Track service health and its downstream impact.
- **Graceful degradation** — Disable lower-priority features progressively under load.
- **Stale fallback** — Serve an eligible cached response while a dependency is unavailable.
- **Request hedging** — Send bounded parallel attempts for slow, safe reads.
- **Fetch** — Protect native outbound fetch requests.
- **Axios** — Protect outgoing NestJS HttpService requests.
- **Server-sent events** — Bound concurrent streams and connection lifetime.
- **NestJS Terminus** — Expose a NestShield health indicator.

### Upgrade notes

Limit hedges to safe reads and account for the second attempt. Scope stale results by authorization context. Keep transient saturation checks on readiness endpoints and configure cancellation on downstream clients.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.3.0/docs/features/dependencies.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.2.0...2.3.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.3.0)

## [2.2.0](https://github.com/ali-master/nest-shield/releases/tag/2.2.0) — Traffic shaping and admission

Reserve capacity, share waiting slots fairly and adapt admission to load, geography and the time of day.

### Added

- **Concurrency limiting** — Cap simultaneous requests per identity or service.
- **Fair queuing** — Distribute processing slots fairly across clients.
- **Backpressure management** — Match incoming work to consumer capacity.
- **Burst control** — Allow brief traffic spikes within a separate burst allowance.
- **Dynamic rate limiting** — Adapt point budgets to measured capacity.
- **Scheduled policies** — Activate rules by time of day or weekday.
- **Bandwidth limiting** — Meter upload and download volume.
- **Geo-based policies** — Select rules by country, region or ASN.

### Upgrade notes

Set bounded queue sizes and independent byte budgets for uploads and downloads. Scheduled policies use UTC. Feed geographic selectors with trusted lookup results and calibrate dynamic limits under realistic load.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.2.0/docs/features/traffic.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.1.0...2.2.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.2.0)

## [2.1.0](https://github.com/ali-master/nest-shield/releases/tag/2.1.0) — Request integrity and abuse prevention

Protect writes, signed events and authentication endpoints against duplicate work and excessive traffic. Combine risk signals before requesting a challenge.

### Added

- **Idempotency protection** — Coordinate duplicate operations and reuse eligible results.
- **Request size protection** — Bound payload size and nesting depth.
- **Replay protection** — Reject stale or reused signed requests.
- **Webhook protection** — Validate signatures, timestamps and event uniqueness.
- **Brute force protection** — Limit failed login attempts by account and source.
- **Progressive penalties** — Increase temporary restrictions after repeated violations.
- **IP reputation** — Assess prior behavior for a source address.
- **Bot detection** — Identify suspicious automated traffic patterns.
- **Risk-based protection** — Choose the protection level using request risk signals.
- **Adaptive CAPTCHA** — Request a challenge when risk warrants it.

### Upgrade notes

Scope keys to authenticated principals and operations. Verify webhook signatures against the original bytes. Use trusted source addresses and configure the CAPTCHA verifier in the application. Process-local state is lost on restart.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.1.0/docs/features/abuse.md) · [All changes](https://github.com/ali-master/nest-shield/compare/2.0.0...2.1.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.1.0)

## [2.0.0](https://github.com/ali-master/nest-shield/releases/tag/2.0.0) — Modular architecture and management dashboard

Use the protection engine outside Nest or mount Policy Studio to inspect live decisions and edit policy revisions.

### Added

- **Policy visualizer** — Show evaluation order and outcomes in a real-time dashboard with a visual configuration editor.
- **Standalone core** — Separate framework-independent protection logic from NestJS adapters.

### Upgrade notes

**Breaking installation change.** Nest peers are optional. Nest applications must explicitly install the [matching companion packages](https://github.com/ali-master/nest-shield/blob/2.0.0/docs/compatibility.md) and their HTTP adapter. The root and `/core` entry points still load Nest. Use `@usex/nest-shield/standalone` in framework-independent code. Restrict Studio to authorized operators and keep the demo on loopback.

[Integration guide](https://github.com/ali-master/nest-shield/blob/2.0.0/docs/features/studio.md) · [All changes](https://github.com/ali-master/nest-shield/compare/1.7.0...2.0.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/2.0.0)

## [1.7.0](https://github.com/ali-master/nest-shield/releases/tag/1.7.0) — AI workloads

Control spending and execution time across model calls, streaming responses, agents and MCP tools.

### Added

- **Token-based rate limiting** — Meter model input and output tokens.
- **LLM cost budgets** — Enforce per-user and per-tenant spending limits.
- **Model-based policies** — Select quotas and rules by model.
- **Streaming token control** — Track consumption and stop eligible streams at their limit.
- **Provider failover** — Retry eligible requests with approved fallback providers.
- **Vercel AI SDK integration** — Connect model calls and usage reports to NestShield.
- **Agent execution budgets** — Bound tool calls, steps and elapsed time.
- **MCP protection** — Apply quotas and concurrency limits to tool calls.

### Upgrade notes

Supply model pricing, token estimates and provider clients. Reconcile estimates with final usage. Permit failover only where a repeated operation is safe. Test cancellation and streaming with your actual provider before rollout.

[Integration guide](https://github.com/ali-master/nest-shield/blob/1.7.0/docs/features/ai.md) · [All changes](https://github.com/ali-master/nest-shield/compare/1.6.0...1.7.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/1.7.0)

## [1.6.0](https://github.com/ali-master/nest-shield/releases/tag/1.6.0) — Policy management

Roll out quota changes in stages. Compare existing and proposed decisions, promote a revision or restore a known policy.

### Added

- **Policy versioning** — Review revisions and restore previous policies.
- **Canary policies** — Evaluate changes on a stable percentage of identities.
- **Policy simulator** — Compare proposed and current outcomes before activation.
- **Policy conflict detection** — Flag conflicting rules before activation.
- **Policy inheritance** — Define how module, controller and method rules compose.
- **Remote configuration** — Validate external policy updates and preserve the last valid configuration.
- **Temporary overrides** — Expire exceptional rules automatically.
- **Policy as code** — Validate JSON and YAML policies and define a rate limiting DSL.

### Upgrade notes

Validate documents before deployment. Keep a last-known-good policy on remote refresh failure. The runtime package includes the YAML parser. Test rule conflicts, canary assignments and override expiry in isolation.

[Integration guide](https://github.com/ali-master/nest-shield/blob/1.6.0/docs/features/policies.md) · [All changes](https://github.com/ali-master/nest-shield/compare/1.5.0...1.6.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/1.6.0)

## [1.5.0](https://github.com/ali-master/nest-shield/releases/tag/1.5.0) — Tenant quotas and metering

Charge the same request against multiple limits and meter usage across subscription plans, teams and organizations.

### Added

- **Multi-dimensional rate limiting** — Evaluate simultaneous IP, user, tenant and API key limits.
- **Hierarchical quotas** — Apply organization, team and user budgets together.
- **Subscription-based quotas** — Assign limits by plan.
- **Usage metering** — Record attributable API usage.
- **Credit-based consumption** — Deduct credits by operation cost.
- **Calendar quotas** — Support daily, weekly and monthly reset boundaries.
- **Quota rollover** — Carry eligible unused credits into the next period.
- **Overage policies** — Define what happens when included usage runs out.
- **Usage webhooks** — Notify applications at configured usage thresholds.
- **Tenant isolation** — Prevent one tenant from consuming another tenant's reserved capacity.

### Upgrade notes

Map authenticated identities to dimensions and choose calendar or fixed periods. Keep tenant capacity separate from billing totals. The in-memory ledger needs a single owner per key across replicas.

[Integration guide](https://github.com/ali-master/nest-shield/blob/1.5.0/docs/features/quotas.md) · [All changes](https://github.com/ali-master/nest-shield/compare/1.4.0...1.5.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/1.5.0)

## [1.4.0](https://github.com/ali-master/nest-shield/releases/tag/1.4.0) — NestJS transports

Apply admission controls beyond HTTP to GraphQL operations, WebSocket events and gRPC calls.

### Added

- **GraphQL protection** — Limit operation depth, complexity and resolver usage.
- **WebSocket protection** — Limit connections, messages and events per identity.
- **gRPC protection** — Apply policies to unary calls and streams.

### Upgrade notes

Configure identities and quotas for each transport. Set GraphQL complexity limits before resolver work, release socket capacity on disconnect and test unary calls separately from streams.

[Integration guide](https://github.com/ali-master/nest-shield/blob/1.4.0/docs/features/transports.md) · [All changes](https://github.com/ali-master/nest-shield/compare/1.3.0...1.4.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/1.4.0)

## [1.3.0](https://github.com/ali-master/nest-shield/releases/tag/1.3.0) — Observability and API documentation

Follow an admission decision from a Nest handler to its trace, audit history, Grafana charts and OpenAPI documentation.

### Added

- **OpenTelemetry integration** — Connect protection decisions to spans and OTLP export.
- **Grafana dashboard templates** — Provide dashboards for quota usage, rejection rates and recovery.
- **Protection audit log** — Record redacted decisions and policy changes with retention controls.
- **Swagger integration** — Document applicable quota headers and 429 and 503 responses.
- **Protection coverage report** — Identify unprotected routes and explicit bypasses.

### Upgrade notes

Supply an application-owned tracer and opt into bounded audit retention. Import the Grafana templates against your Prometheus data source. Review coverage findings before treating a route as protected.

[Integration guide](https://github.com/ali-master/nest-shield/blob/1.3.0/docs/features/observability.md) · [All changes](https://github.com/ali-master/nest-shield/compare/1.2.0...1.3.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/1.3.0)

## [1.2.0](https://github.com/ali-master/nest-shield/releases/tag/1.2.0) — Resource isolation and recovery

Isolate an unreliable upstream and keep retry traffic within a shared budget. Promise-based provider methods can combine queues, deadlines and coalescing.

### Added

- **Bulkhead isolation** — Reserve separate concurrency and queue capacity for each dependency.
- **Retry policy** — Retry eligible operations with bounded exponential backoff and jitter.
- **Retry budget** — Cap additional attempts during sustained failures.
- **Timeout and cancellation** — Propagate deadlines through AbortSignal to cooperating operations.
- **Request coalescing** — Share one in-flight operation across equivalent, authorized reads.

### Upgrade notes

Use singleton providers for shared limits. Restrict retries to operations that can be repeated safely and include authorization scope in coalescing keys. Pass the operation signal to I/O that supports cancellation.

[Integration guide](https://github.com/ali-master/nest-shield/blob/1.2.0/docs/features/resilience.md) · [All changes](https://github.com/ali-master/nest-shield/compare/1.1.0...1.2.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/1.2.0)

## [1.1.0](https://github.com/ali-master/nest-shield/releases/tag/1.1.0) — Rate-limit decisions

Measure how an expensive route would affect its quota before turning enforcement on. Request costs, shadow counters and decision callbacks let operators test a proposed policy with live traffic.

### Added

- **Weighted rate limiting** — Charge a fixed or calculated point cost and refund the original cost on qualifying responses.
- **Shadow mode** — Evaluate a separate rate-limit counter without enforcing its quota or sending its headers.
- **Decision explanation** — Report the rate-limit outcome, reason, point totals and timing to server-side observers.

### Runtime, fixes and delivery

- Updated the ESM entry points, runtime dependencies, TypeScript toolchain and NestJS peer compatibility. The playground supports Express and Fastify.
- Fixed atomic shared quotas, storage cleanup, route policy resolution, trusted identity handling and adapter-specific responses.
- Corrected overload queue cancellation, circuit breaker fallbacks, shutdown draining and shared provider registration.
- Bounded metric collection and monitoring expressions. Fixed anomaly detector contracts, module initialization and cleanup.
- Added notification delivery and failure tracking, SMTP support, packaged-consumer tests, runtime CI checks and refreshed project artwork.

### Upgrade notes

Start in shadow mode with a separate quota namespace. Verify calculated costs and refunds, then switch to enforcement. Review the [runtime and companion packages](https://github.com/ali-master/nest-shield/blob/1.1.0/docs/compatibility.md) before upgrading. This build targets Node.js 22.18+, 24.11+ or 26 and NestJS 10–12.

[Integration guide](https://github.com/ali-master/nest-shield/blob/1.1.0/docs/features/rate-limiting.md) · [All changes](https://github.com/ali-master/nest-shield/compare/1.0.0...1.1.0) · [npm package](https://www.npmjs.com/package/@usex/nest-shield/v/1.1.0)

## [1.0.0](https://github.com/ali-master/nest-shield/releases/tag/1.0.0)

Initial public release of NestShield with rate limiting, throttling, overload protection, circuit breakers, storage adapters, monitoring and anomaly detection.
