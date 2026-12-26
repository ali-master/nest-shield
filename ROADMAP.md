# NestShield roadmap

The numbers are stable feature IDs. A checked box means the implementation, tests and documentation are in the repository. Release status is tracked separately. Each numbered release targets a separate npm publication of `@usex/nest-shield`. See [the changelog](./CHANGELOG.md) for released versions.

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

## 1.1.0 · Rate-limit decisions · Released

- [x] 01. **Weighted rate limiting** — Charge a fixed or calculated point cost and refund the original cost on qualifying responses.
- [x] 31. **Shadow mode** — Evaluate a separate rate-limit counter without enforcing its quota or sending its headers.
- [x] 35. **Decision explanation** — Report the rate-limit outcome, reason, point totals and timing to server-side observers.

See the [rate limiting guide](docs/features/rate-limiting.md) for examples and migration details. These features apply to the rate limiter. Other protection mechanisms retain their existing behavior.

## 1.2.0 · Resource isolation and recovery · Released

See the [resilience guide](docs/features/resilience.md) for provider examples and operational limits.

- [x] 11. **Bulkhead isolation** — Reserve separate concurrency and queue capacity for each dependency.
- [x] 12. **Retry policy** — Retry eligible operations with bounded exponential backoff and jitter.
- [x] 13. **Retry budget** — Cap additional attempts during sustained failures.
- [x] 14. **Timeout and cancellation** — Propagate deadlines through AbortSignal to cooperating operations.
- [x] 16. **Request coalescing** — Share one in-flight operation across equivalent, authorized reads.

## 1.3.0 · Observability and API documentation · Released

See the [integration guide](docs/features/observability.md) for setup and verification.

- [x] 41. **OpenTelemetry integration** — Connect protection decisions to spans and OTLP export.
- [x] 42. **Grafana dashboard templates** — Provide dashboards for quota usage, rejection rates and recovery.
- [x] 43. **Protection audit log** — Record redacted decisions and policy changes with retention controls.
- [x] 61. **Swagger integration** — Document applicable quota headers and 429 and 503 responses.
- [x] 82. **Protection coverage report** — Identify unprotected routes and explicit bypasses.

## 1.4.0 · NestJS transports · Released

See the [integration guide](docs/features/transports.md) for setup and limitations.

- [x] 51. **GraphQL protection** — Limit operation depth, complexity and resolver usage.
- [x] 52. **WebSocket protection** — Limit connections, messages and events per identity.
- [x] 53. **gRPC protection** — Apply policies to unary calls and streams.

## 1.5.0 · Tenant quotas and metering · Released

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

## 1.6.0 · Policy management · Released

See the [integration guide](docs/features/policies.md) for setup and limitations.

- [x] 32. **Policy versioning** — Review revisions and restore previous policies.
- [x] 33. **Canary policies** — Evaluate changes on a stable percentage of identities.
- [x] 34. **Policy simulator** — Compare proposed and current outcomes before activation.
- [x] 36. **Policy conflict detection** — Flag conflicting rules before activation.
- [x] 37. **Policy inheritance** — Define how module, controller and method rules compose.
- [x] 38. **Remote configuration** — Validate external policy updates and preserve the last valid configuration.
- [x] 39. **Temporary overrides** — Expire exceptional rules automatically.
- [x] 40. **Policy as code** — Validate JSON and YAML policies and define a rate limiting DSL.

## 1.7.0 · AI workloads · Released

See the [integration guide](docs/features/ai.md) for setup and limitations.

- [x] 71. **Token-based rate limiting** — Meter model input and output tokens.
- [x] 72. **LLM cost budgets** — Enforce per-user and per-tenant spending limits.
- [x] 73. **Model-based policies** — Select quotas and rules by model.
- [x] 74. **Streaming token control** — Track consumption and stop eligible streams at their limit.
- [x] 75. **Provider failover** — Retry eligible requests with approved fallback providers.
- [x] 76. **Vercel AI SDK integration** — Connect model calls and usage reports to NestShield.
- [x] 77. **Agent execution budgets** — Bound tool calls, steps and elapsed time.
- [x] 78. **MCP protection** — Apply quotas and concurrency limits to tool calls.

## 2.0.0 · Modular architecture and management dashboard · Released

See the [integration guide](docs/features/studio.md) for setup and limitations.

- [x] 89. **Policy visualizer** — Show evaluation order and outcomes in a real-time dashboard with a visual configuration editor.
- [x] 90. **Standalone core** — Separate framework-independent protection logic from NestJS adapters.

## Priorities after 2.0.0

See the [verification results and commit pairs](docs/release-verification-2.x.md) for all 46 features.

Release order and the order within each release give the implementation priority. IDs stay stable. Start with protections for irreversible operations and untrusted input. Build shared capacity controls before the integrations that consume them. Use the resulting signals and policy contracts for operational and developer tools.

## 2.1.0 · Request integrity and abuse prevention · Released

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

## 2.2.0 · Traffic shaping and admission · Released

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

## 2.3.0 · Dependency resilience and HTTP clients · Released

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

## 2.4.0 · Messaging and database capacity · Released

See the [integration guide](docs/features/workers.md).

Protect message handlers, workers, queries and connections with the shared admission controls.

- [x] 54. **NestJS microservices** — Cover Kafka, RabbitMQ, NATS and TCP handlers.
- [x] 55. **BullMQ** — Limit worker concurrency and job consumption.
- [x] 58. **Prisma** — Limit query concurrency and duration.
- [x] 59. **TypeORM** — Protect connection pool capacity.

## 2.5.0 · Operational insights · Released

See the [integration guide](docs/features/operations.md).

Measure reliability, inspect decisions, investigate correlated failures and estimate future capacity and avoided costs.

- [x] 44. **SLO and error budgets** — Adjust protection as reliability budgets are depleted.
- [x] 45. **Traffic heatmap** — Compare load across routes over time.
- [x] 47. **Live request inspector** — Inspect redacted protection decisions in real time.
- [x] 50. **Alert correlation** — Group related alerts and suppress duplicates.
- [x] 46. **Root cause analysis** — Correlate failures and identify likely contributing factors.
- [x] 48. **Capacity forecasting** — Estimate when capacity will run out.
- [x] 49. **Cost analytics** — Estimate resource use and costs avoided by protection.

## 2.6.0 · Testing, setup and migration · Released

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

## Priorities after 2.6.0

All 100 features in the four phases below are implemented and released. The [local verification report](./docs/release-verification-2.7-3.0.md) lists the candidate snapshots, integration coverage, limitations and commit pairs. The priority table reflects the original delivery plan. Dependencies were implemented before their consumers within each release.

| Rank | ID | Feature |
| --- | --- | --- |
| 1 | 91 | Distributed Quota Ledger |
| 2 | 94 | Distributed Idempotency |
| 3 | 92 | Distributed Concurrency Limiter |
| 4 | 93 | Distributed Circuit Breaker |
| 5 | 110 | Transactional Outbox |
| 6 | 111 | Reliable Webhook Delivery |
| 7 | 103 | Token Bucket |
| 8 | 101 | Sliding Window Log |
| 9 | 119 | Deadline Propagation |
| 10 | 117 | Adaptive Concurrency |
| 11 | 133 | Persistent Policy Repository |
| 12 | 134 | Policy Distribution |
| 13 | 149 | PostgreSQL Integration |
| 14 | 141 | OpenTelemetry Metrics |
| 15 | 163 | Centralized AI Gateway |

## 2.7.0 · Distributed protection · Released

See the [integration guide](docs/features/distributed.md).

Critical priority.

- [x] 91. **Distributed Quota Ledger** — Reserve multidimensional quotas atomically across Redis clients.
- [x] 92. **Distributed Concurrency Limiter** — Bound simultaneous operations across replicas.
- [x] 93. **Distributed Circuit Breaker** — Share breaker state and coordinate half-open probes.
- [x] 94. **Distributed Idempotency** — Coordinate duplicate operations across servers.
- [x] 95. **Distributed Replay Protection** — Consume signed nonces once across replicas.
- [x] 96. **Distributed Retry Budget** — Share a service-wide retry allowance.
- [x] 97. **Distributed AI Budget** — Reserve and settle token and cost budgets across workers.
- [x] 98. **Distributed Lease Management** — Provide expiring leases with renewal and fencing tokens.
- [x] 99. **Redis Cluster & Sentinel Support** — Route distributed operations through Cluster and Sentinel during failover.
- [x] 100. **Storage Failure Policies** — Select fail-open, fail-closed or emergency capacity per policy.

## 2.8.0 · Advanced rate limiting · Released

See the [integration guide](docs/features/algorithms.md).

Critical priority.

- [x] 101. **Sliding Window Log** — Enforce an exact rolling window.
- [x] 102. **Sliding Window Counter** — Approximate a rolling window with bounded counter storage.
- [x] 103. **Token Bucket** — Allow bursts with configurable replenishment.
- [x] 104. **Leaky Bucket** — Pace outgoing work at a fixed rate.
- [x] 105. **GCRA Algorithm** — Control request spacing with a theoretical arrival time.
- [x] 106. **Composite Rate Limiting** — Combine multiple algorithms for one endpoint.
- [x] 107. **Response-Based Charging** — Calculate cost from response status, size or duration.
- [x] 108. **Quota Borrowing** — Lend unused tenant allowances within configured limits.

## 2.9.0 · Reliable delivery and persistence · Released

See the [integration guide](docs/features/delivery.md).

Critical priority.

- [x] 109. **Persistent Usage Ledger** — Store account and organization usage durably.
- [x] 110. **Transactional Outbox** — Record outgoing events in the same transaction as usage.
- [x] 111. **Reliable Webhook Delivery** — Retry failed deliveries with bounded backoff.
- [x] 112. **Signed Outbound Webhooks** — Authenticate outgoing events and support key rotation.
- [x] 113. **Dead Letter Queue** — Retain failed deliveries for review and replay.
- [x] 114. **Event Deduplication** — Prevent duplicate usage processing.
- [x] 115. **Usage Reconciliation** — Compare recorded and settled amounts and apply corrections.
- [x] 116. **State Snapshot & Restore** — Export and restore validated service state.

## 2.10.0 · Advanced resilience · Released

See the [integration guide](docs/features/recovery.md).

Critical priority.

- [x] 117. **Adaptive Concurrency** — Adjust active capacity from observed latency.
- [x] 118. **Gradient-Based Limiting** — Detect saturation from changes in response time.
- [x] 119. **Deadline Propagation** — Carry remaining request deadlines across service boundaries.
- [x] 120. **Retry-After Awareness** — Respect upstream retry delays.
- [x] 121. **Retry Storm Prevention** — Detect and reduce cascading retries across callers.
- [x] 122. **Fallback Chains** — Try ordered alternatives on eligible failures.
- [x] 123. **Circuit Breaker Recovery Ramp** — Restore traffic gradually after recovery.
- [x] 124. **Dependency-Aware Load Shedding** — Shed requests selectively by required dependency health.

## 2.11.0 · API security · Released

See the [integration guide](docs/features/api-security.md).

High priority.

- [x] 125. **Request Schema Enforcement** — Enforce application-defined input contracts.
- [x] 126. **Content-Type Enforcement** — Check declared media types and payload compatibility.
- [x] 127. **Multipart Upload Protection** — Limit files, fields, file bytes and total upload size.
- [x] 128. **Decompression Protection** — Bound inflated bytes and compression ratios.
- [x] 129. **Sensitive Data Redaction** — Remove secrets from logs, traces and reports.
- [x] 130. **API Key Lifecycle Hooks** — Consult identity providers for expiry, revocation and rotation.
- [x] 131. **Session Concurrency Control** — Limit active sessions per user.
- [x] 132. **Outbound Request Policies** — Restrict outbound destinations, protocols and redirects.

## 2.12.0 · Enterprise policy management · Released

See the [integration guide](docs/features/policy-operations.md).

High priority.

- [x] 133. **Persistent Policy Repository** — Store revisions in a persistent backend.
- [x] 134. **Policy Distribution** — Propagate active policy revisions across instances.
- [x] 135. **Policy Diff** — Describe changes between two policy revisions.
- [x] 136. **Approval Workflow** — Require independent approval before activation.
- [x] 137. **Policy RBAC** — Separate read, edit, approve and publish permissions.
- [x] 138. **Scheduled Policy Deployment** — Activate a specific revision at a scheduled time.
- [x] 139. **Automatic Policy Rollback** — Revert deployments when error thresholds are exceeded.
- [x] 140. **Configuration Drift Detection** — Find divergent active policies across services.

## 2.13.0 · Advanced observability · Released

See the [integration guide](docs/features/telemetry.md).

High priority.

- [x] 141. **OpenTelemetry Metrics** — Export decision and performance measurements.
- [x] 142. **OpenTelemetry Logs** — Emit structured logs correlated with traces.
- [x] 143. **Prometheus Exemplars** — Connect metric observations to sampled traces.
- [x] 144. **High-Cardinality Protection** — Bound distinct metric label combinations.
- [x] 145. **Distributed Request Timeline** — Show request paths across services.
- [x] 146. **Incident Timeline** — Order failures, policy changes and recovery events.
- [x] 147. **Persistent Audit Log** — Persist and search decision and change history.
- [x] 148. **Metric Exporter Health** — Track exporter failures, delays and dropped data.

## 2.14.0 · Database protection · Released

See the [integration guide](docs/features/databases.md).

High priority.

- [x] 149. **PostgreSQL Integration** — Protect pg operations and pool capacity.
- [x] 150. **MongoDB & Mongoose Integration** — Bound database concurrency and execution time.
- [x] 151. **Drizzle ORM Integration** — Apply policies to Drizzle query execution.
- [x] 152. **Sequelize Integration** — Protect Sequelize queries and transactions.
- [x] 153. **Query Fingerprinting** — Group similar queries without retaining sensitive values.
- [x] 154. **N+1 Query Detection** — Find repeated query patterns within a request.
- [x] 155. **Transaction Budget** — Limit transaction duration, operations and resource use.

## 2.15.0 · Event-driven architecture · Released

See the [integration guide](docs/features/events.md).

High priority.

- [x] 156. **Kafka Consumer Lag Protection** — Adjust consumption using lag and available capacity.
- [x] 157. **RabbitMQ Adaptive Prefetch** — Adjust prefetch to worker health.
- [x] 158. **NATS JetStream Integration** — Control in-flight messages and acknowledgement timing.
- [x] 159. **Poison Message Handling** — Isolate repeatedly failing messages.
- [x] 160. **Queue Backlog Protection** — Bound pending work before enqueue.
- [x] 161. **Producer Rate Limiting** — Limit message publication to brokers.
- [x] 162. **Event Priority Scheduling** — Order events by priority and expiry.

## 2.16.0 · AI gateway and agent security · Released

See the [integration guide](docs/features/ai-gateway.md).

Medium priority.

- [x] 163. **Centralized AI Gateway** — Apply consistent policies to several model providers.
- [x] 164. **AI Request Routing** — Choose models by cost, capacity, latency and organization policy.
- [x] 165. **Semantic Cache** — Reuse eligible results inside authorization boundaries.
- [x] 166. **Prompt Privacy Filter** — Redact sensitive inputs before model calls.
- [x] 167. **Tool Permission Policies** — Authorize agent operations and tool arguments.
- [x] 168. **Agent Loop Detection** — Detect repeated tool sequences and bound loops.
- [x] 169. **AI Usage Reconciliation** — Compare metered and provider-reported usage.

## 2.17.0 · Adaptive intelligence · Released

See the [integration guide](docs/features/learning.md).

Medium priority.

- [x] 170. **Automatic Baseline Learning** — Learn ordinary traffic patterns per route.
- [x] 171. **Seasonal Traffic Policies** — Adjust limits by hourly, daily and weekly patterns.
- [x] 172. **Automatic Policy Recommendations** — Suggest settings from observed demand.
- [x] 173. **Anomaly-Driven Protection** — Apply temporary protection when anomalies are detected.
- [x] 174. **Model Drift Detection** — Measure deterioration in detector accuracy.
- [x] 175. **Feedback-Based Tuning** — Adjust recommendations using operator feedback.

## 2.18.0 · Cloud native and Kubernetes · Released

See the [integration guide](docs/features/kubernetes.md).

Medium priority.

- [x] 176. **Kubernetes Operator** — Reconcile protection policies in Kubernetes.
- [x] 177. **Custom Resource Definitions** — Declare policies as Kubernetes resources.
- [x] 178. **HPA Metrics Integration** — Expose metrics for horizontal pod autoscaling.
- [x] 179. **KEDA Integration** — Supply scaling signals for backlog and saturation.
- [x] 180. **Helm Chart** — Install and configure management components.

## 2.19.0 · Developer experience · Released

See the [integration guide](docs/features/developer-tools.md).

Medium priority.

- [x] 181. **VS Code Extension** — Provide policy validation, completions and route guidance.
- [x] 182. **WebStorm Integration** — Support policies and decorators in JetBrains IDEs.
- [x] 183. **Policy Language Server** — Share policy editing features through LSP.
- [x] 184. **GitHub Action** — Check policy changes and simulate traffic in pull requests.
- [x] 185. **Interactive Policy Playground** — Create, compare and test policies in a browser.

## 3.0.0 · Modular architecture and control plane · Released

See the [integration guide](docs/features/platform.md).

Strategic priority.

- [x] 186. **Modular Package Architecture** — Separate installable npm packages while retaining the main package.
- [x] 187. **Official Plugin SDK** — Define contracts for adapters, detectors, policies and integrations.
- [x] 188. **Centralized Control Plane** — Manage multiple services and environments in a central dashboard.
- [x] 189. **Multi-Environment Management** — Promote policies across development, staging and production.
- [x] 190. **Multi-Region Protection** — Coordinate quotas and capacity across regions.


## Priorities after 3.0.0

The release sequence below preserves feature IDs. Within each release, prerequisites come first. The top twenty by implementation priority are listed here.

| Rank | ID | Feature | Complexity |
| --- | --- | --- | --- |
| 1 | 191 | Unified Policy Runtime | High |
| 2 | 192 | Protection Pipeline | High |
| 3 | 194 | Quota Reservation | High |
| 4 | 195 | Commit & Refund | High |
| 5 | 193 | Atomic Admission Control | Very high |
| 6 | 201 | Distributed Token Bucket | Medium |
| 7 | 206 | Idempotency Heartbeat | Medium |
| 8 | 211 | Last Known Good Policy | Medium |
| 9 | 212 | Policy Watch & Push Updates | Medium |
| 10 | 213 | Distributed Rollout Acknowledgement | High |
| 11 | 215 | Emergency Kill Switch | Medium |
| 12 | 219 | Trusted Proxy Resolution | Medium |
| 13 | 223 | JSON Complexity Protection | Medium |
| 14 | 235 | Weighted Fair Queuing | High |
| 15 | 239 | Event Loop Lag Protection | Medium |
| 16 | 247 | SLO Burn Rate Protection | High |
| 17 | 251 | PostgreSQL State Backend | Very high |
| 18 | 257 | Local Quota Allocation | Very high |
| 19 | 259 | AI Streaming Cost Enforcement | High |
| 20 | 262 | Human Approval Policies | High |

## 3.1.0 · Unified Protection Engine · Unreleased

Critical priority.

- [x] 191. **Unified Policy Runtime** — Run local and distributed policies through a shared API.
- [x] 192. **Protection Pipeline** — Compose rate limits, quota, breakers and other protections in one chain.
- [x] 193. **Atomic Admission Control** — Reserve all eligible limits together without partial charges.
- [x] 194. **Quota Reservation** — Reserve units before execution.
- [x] 195. **Commit & Refund** — Settle actual consumption or refund failed work.
- [x] 196. **Unified Decision Context** — Share decisions across guards, interceptors and services.
- [x] 197. **Async Policy Resolution** — Resolve dynamic policies through asynchronous providers.
- [x] 198. **Policy Compilation** — Compile policies at load time to reduce request overhead.
- [x] 199. **Protection Dependency Graph** — Order protections by dependency and detect cycles.
- [x] 200. **Unified Protection Decorator** — Configure a typed stack of protections in one Nest decorator.

## 3.2.0 · Distributed Consistency · Unreleased

Critical priority.

- [x] 201. **Distributed Token Bucket** — Share capacity and refill rates across replicas.
- [x] 202. **Distributed Sliding Window** — Run exact and approximate sliding windows on Redis.
- [x] 203. **Distributed GCRA** — Enforce request spacing across replicas.
- [x] 204. **Distributed Composite Limiter** — Charge multiple distributed algorithms atomically.
- [x] 205. **Reservation Expiration Recovery** — Recover expired reservations after worker crashes.
- [x] 206. **Idempotency Heartbeat** — Renew ownership of long running operations.
- [x] 207. **Idempotency Result Replay** — Replay retained HTTP status, headers and body.
- [x] 208. **Concurrent Duplicate Waiting** — Wait for results of matching in-flight requests.
- [x] 209. **Distributed Request Coalescing** — Combine equivalent requests across servers.
- [x] 210. **Clock Skew Compensation** — Handle server clock differences in time-based controls.

## 3.3.0 · Production Reliability · Unreleased

Critical priority.

- [x] 211. **Last Known Good Policy** — Continue using a validated policy during control plane outages.
- [x] 212. **Policy Watch & Push Updates** — Push changes via Pub/Sub and recover missed revisions.
- [x] 213. **Distributed Rollout Acknowledgement** — Track installation acknowledgements from replicas.
- [x] 214. **Progressive Policy Rollout** — Increase rollout in stages with health checks.
- [x] 215. **Emergency Kill Switch** — Suspend a policy immediately with a recorded reason and expiry.
- [x] 216. **Retry Budget Propagation** — Pass remaining retry allowances between services.
- [x] 217. **Circuit Breaker Partitioning** — Isolate breakers by operation, tenant or region.
- [x] 218. **Adaptive Queue Timeout** — Adapt wait time to available capacity and remaining deadline.

## 3.4.0 · Advanced API Security · Unreleased

Critical priority.

- [x] 219. **Trusted Proxy Resolution** — Resolve client addresses through explicitly trusted proxy chains.
- [x] 220. **IP Subnet Rate Limiting** — Limit traffic by IPv4 and IPv6 subnet.
- [x] 221. **Request Normalization** — Canonicalize paths, headers and queries before key generation.
- [x] 222. **HTTP Parameter Pollution Protection** — Handle duplicate parameters and ambiguous inputs.
- [x] 223. **JSON Complexity Protection** — Bound nesting, keys, arrays and total complexity.
- [x] 224. **GraphQL Persisted Query Enforcement** — Allow registered queries and control unknown operations.
- [x] 225. **WebSocket Message Schema Protection** — Check schemas, size and rate per event.
- [x] 226. **Outbound DNS & Address Validation** — Validate resolved destinations and redirects.

## 3.5.0 · Enterprise Quota & Billing · Unreleased

High priority.

- [x] 227. **Entitlement Engine** — Grant feature access by subscription plan.
- [x] 228. **Tiered Usage Pricing** — Charge progressive price tiers.
- [x] 229. **Volume-Based Pricing** — Select a unit price from total usage.
- [x] 230. **Prepaid Credit Wallet** — Track top-ups, draws, reservations and expiring balances.
- [x] 231. **Spending Caps** — Enforce daily, monthly and organizational spending limits.
- [x] 232. **Stripe Billing Integration** — Bridge metered usage and subscription events to Stripe Billing.
- [x] 233. **Usage Statement Generation** — Generate periodic usage and cost reports by operation.
- [x] 234. **Billing Dispute Replay** — Reproduce charges with historical policies and prices.

## 3.6.0 · Intelligent Traffic Management · Unreleased

High priority.

- [x] 235. **Weighted Fair Queuing** — Allocate queue service by tenant weights.
- [x] 236. **Priority Inversion Protection** — Prevent critical requests from waiting behind low priority work.
- [x] 237. **Reserved Capacity Pools** — Reserve headroom for critical operations and premium customers.
- [x] 238. **Latency-Aware Load Shedding** — Shed by p95 and p99 latency.
- [x] 239. **Event Loop Lag Protection** — Reduce admission when event loop delays increase.
- [x] 240. **Memory Pressure Protection** — Limit admission by heap, RSS and memory pressure.
- [x] 241. **CPU Pressure Protection** — Adjust capacity by CPU utilization and container limits.
- [x] 242. **Predictive Pre-Throttling** — Reduce admission gradually before projected saturation.

## 3.7.0 · Observability & Diagnostics · Unreleased

High priority.

- [x] 243. **Decision Waterfall** — Show timing and outcome of each protection stage.
- [x] 244. **Distributed Decision Explorer** — Search decisions across services.
- [x] 245. **Policy Impact Analysis** — Estimate effects on users, revenue and denials.
- [x] 246. **False Positive Tracking** — Track legitimate requests blocked in error.
- [x] 247. **SLO Burn Rate Protection** — Trigger protection based on error budget burn.
- [x] 248. **Runtime Overhead Profiler** — Measure CPU, memory and latency per protection.
- [x] 249. **Incident Replay** — Reconstruct dependency health, policies and decisions for an incident.
- [x] 250. **Automated Incident Reports** — Generate incident timelines, related factors and measured effects.

## 3.8.0 · Storage & Infrastructure · Unreleased

High priority.

- [x] 251. **PostgreSQL State Backend** — Atomically store quotas, reservations and idempotency in PostgreSQL.
- [x] 252. **DynamoDB State Backend** — Persist distributed state with conditional writes.
- [x] 253. **Valkey Native Support** — Verify native Valkey compatibility.
- [x] 254. **Redis Functions Backend** — Execute high volume operations with Redis Functions.
- [x] 255. **Storage Capability Negotiation** — Discover backend atomicity and supported operations.
- [x] 256. **Online Storage Migration** — Migrate state gradually with consistency checks.
- [x] 257. **Local Quota Allocation** — Assign replicas blocks of shared quota to reduce round trips.
- [x] 258. **Regional Escrow Quotas** — Partition budgets across regions for bounded disconnected operation.

## 3.9.0 · AI & Agent Protection · Unreleased

Medium priority.

- [x] 259. **AI Streaming Cost Enforcement** — Apply cost ceilings as streaming responses arrive.
- [x] 260. **Shared Agent Budget** — Share budgets across parent and child agents.
- [x] 261. **Multi-Agent Concurrency Control** — Limit agents and tools per workflow.
- [x] 262. **Human Approval Policies** — Require human approval for sensitive tool calls.
- [x] 263. **Tool Output Validation** — Validate tool responses before returning them to a model.
- [x] 264. **Agent Data Access Boundaries** — Restrict per-agent resources and data.
- [x] 265. **RAG Retrieval Budget** — Cap documents, context size and retrieval cost.
- [x] 266. **AI Budget Forecasting** — Estimate spend and time to budget exhaustion.

## 3.10.0 · Cloud & Service Mesh · Unreleased

Medium priority.

- [x] 267. **Envoy External Rate Limit Service** — Serve rate limit decisions through the Envoy interface.
- [x] 268. **Envoy External Authorization** — Expose protection decisions through external authorization.
- [x] 269. **Istio Integration** — Apply policies to service mesh traffic.
- [x] 270. **Kubernetes Gateway API Integration** — Bind policies to Gateway and HTTPRoute resources.
- [x] 271. **Terraform Provider** — Manage policies, services and environments with Terraform.
- [x] 272. **OpenFeature Integration** — Gate protections and rollouts through feature flags.

## 3.11.0 · Developer Experience · Unreleased

Medium priority.

- [x] 273. **Policy Type Generation** — Generate TypeScript types from policies.
- [x] 274. **OpenAPI Policy Importer** — Infer initial policies from OpenAPI specifications.
- [x] 275. **Policy Unit Test Generator** — Generate boundary and combined rule tests.
- [x] 276. **Protection Testcontainers** — Provision Redis, PostgreSQL and message brokers for tests.
- [x] 277. **Framework Migration Codemods** — Transform existing third-party protection configuration.
- [x] 278. **Performance Regression CI** — Detect latency, memory and throughput regressions in pull requests.

## 3.12.0 · Governance & Compliance · Unreleased

Medium priority.

- [x] 279. **Resource-Scoped RBAC** — Scope grants to service, environment, organization and policy.
- [x] 280. **Separation of Duties** — Enforce distinct author, reviewer and publisher identities.
- [x] 281. **Time-Limited Access** — Expire temporary administrative grants.
- [x] 282. **Immutable Audit Storage** — Export audit events to write-once storage.
- [x] 283. **Data Retention Policies** — Define retention, deletion and anonymization rules.
- [x] 284. **Compliance Evidence Export** — Produce technical evidence for control reviews.

## 4.0.0 · Universal Protection Platform · Unreleased

Strategic priority.

- [x] 285. **Framework-Agnostic Adapter API** — Connect protection to frameworks with a shared contract.
- [x] 286. **Official Express & Fastify Packages** — Install standalone Express and Fastify adapters without NestJS.
- [x] 287. **Hono & Elysia Integration** — Support Hono, Elysia and Bun applications independently.
- [x] 288. **Edge Runtime Engine** — Provide a lightweight Web Standards engine for edge runtimes.
- [x] 289. **Protection Sidecar** — Expose protection to non-JavaScript services.
- [x] 290. **Extensible Control Plane API** — Offer versioned management APIs for dashboards, CLI and external SDKs.

## Release process

For each version, update the feature checklist and release notes, run the project checks in [.release-it.json](.release-it.json), exercise Redis and Memcached, and inspect the npm tarball. Publication is a separate step. The existing release workflow bumps the npm version, updates the lockfile, tags and pushes the release, creates a GitHub release and publishes to npm. Confirm the published package version before marking a release as published.
