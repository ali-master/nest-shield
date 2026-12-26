# Local verification for 2.7.0 through 3.0.0

All 100 additions in the [roadmap](../ROADMAP.md#priorities-after-260) have separate implementation and test commits. The test commit for each feature includes its guide and checklist entry. IDs are stable across releases. The checks below refer to local candidates. Publication and tagging are separate steps.

## Candidate results

Each snapshot came from a Git archive at the listed commit. The test totals are cumulative. The version was set in the temporary package before consumer installation. The checked-in main package remains at 2.6.0 until release preparation. The archive file counts exclude later follow-up work.

| Candidate and guide | Commit | Features | Tests passed | Nest consumer runs | Tarball files |
| --- | --- | ---: | ---: | ---: | ---: |
| [2.7.0](features/distributed.md) | `c90a1b0` | 10 | 404 | 12 | 451 |
| [2.8.0](features/algorithms.md) | `3c83b56` | 8 | 412 | 12 | 470 |
| [2.9.0](features/delivery.md) | `825d4e8` | 8 | 420 | 12 | 487 |
| [2.10.0](features/recovery.md) | `b4611b2` | 8 | 428 | 12 | 504 |
| [2.11.0](features/api-security.md) | `f97b8cc` | 8 | 436 | 12 | 521 |
| [2.12.0](features/policy-operations.md) | `f068c3e` | 8 | 444 | 12 | 538 |
| [2.13.0](features/telemetry.md) | `a6f12a5` | 8 | 452 | 12 | 555 |
| [2.14.0](features/databases.md) | `96b785a` | 7 | 459 | 12 | 570 |
| [2.15.0](features/events.md) | `c1b73b3` | 7 | 466 | 12 | 585 |
| [2.16.0](features/ai-gateway.md) | `700d46f` | 7 | 473 | 12 | 600 |
| [2.17.0](features/learning.md) | `1e5d649` | 6 | 479 | 12 | 613 |
| [2.18.0](features/kubernetes.md) | `42d7c2e` | 5 | 484 | 12 | 630 |
| [2.19.0](features/developer-tools.md) | `dd40e7d` | 5 | 489 | 12 | 642 |
| [3.0.0](features/platform.md) | `44ab9c5` | 5 | 494 | 12 | 652 |

Across 14 snapshots, all 168 Nest consumer runs passed. Each used one HTTP adapter, Express or Fastify, with Nest 10, 11 or 12 and either Node 26 or Bun 1.5. Each request sequence returned 200, 200 and 429. Another 28 standalone runs checked the framework-independent entry point. The package checks exercise imports, declarations and HTTP behavior. They do not cover every combination of features.

## Final checkout

A fresh installation with npm ci passed both builds, type checking and lint. The final Redis and Memcached run passed 494 tests across 184 files after the follow-up assertions. Lint reported 178 warnings in unchanged files and none in changed files. The production dependency audit reported zero known vulnerabilities at verification time. Each of the 100 new features has a dedicated spec file.

## Reproducing the checks

Use a clean checkout and install the pinned dependencies. The root package, playground and scripts share the lockfile. The normal suite includes integration tests gated by local service ports. Use disposable instances. The Redis and Memcached checks in this run used Redis 8 and Memcached 1.6.

```sh
npm ci --ignore-scripts
npm run build:all
npm run typecheck:all
npm run lint:all
# Set SHIELD_TEST_REDIS_PORT and SHIELD_TEST_MEMCACHED_PORT to the actual local ports.
npm test
SHIELD_TEST_BUN=1 npm run test:package
npm audit --omit=dev
```

The following checks require Docker, Chromium or additional local tools. Run them sequentially from the repository root. The browser scripts accept CHROMIUM_PATH for a locally installed executable. The control plane check also needs SHIELD_TEST_REDIS_PORT.

```sh
bash scripts/check-redis-topology.sh
bash scripts/check-databases.sh
bash scripts/check-brokers.sh
npm run test:studio
node scripts/check-control.mjs
npm run pack:modules
SHIELD_TEST_BUN=1 node scripts/check-modules.mjs
helm lint deploy/chart
```

## Integration coverage and limits

- **Redis.** The topology lab used Redis 7.4 for Cluster and Sentinel. It exercised primary promotion. Independent clients verified cross-worker behavior, including regional capacity and tenant quotas. There was no WAN partition test.
- **Persistence.** SQLite tests exercised reopen, rollback, event deduplication, corrections and audit queries. Provision backups and a retention policy separately.
- **Data clients.** PostgreSQL and MongoDB ran in disposable containers. The checks covered pg, Drizzle, Sequelize rollback, the native MongoDB driver and Mongoose.
- **Messaging.** Kafka, RabbitMQ and JetStream ran on an isolated Docker network. Producer rejection, partition intake, prefetch, redelivery and acknowledgement passed. The broker run emitted a Node timer warning. Broker disaster recovery was outside the test.
- **Management.** Chromium exercised the Policy Studio preview, invalid input, live changes and mobile layout. Two independent sessions exercised author and reviewer roles in the control plane. Both used local fixtures.
- **Kubernetes.** A disposable kind cluster accepted the structural CRD and example. Helm deployed the controller and it reconciled the example from 25 to 37 units. The API server accepted the generated HPA and KEDA ScaledObject in server-side dry runs with KEDA installed. Scaling under load was not measured.
- **Developer tools.** VSIX packaging, JSON schema checks, template files, LSP over stdio and local Action execution were checked. The extensions were not exercised in interactive IDE sessions or the Action in a hosted runner.
- **External services.** AI provider calls, identity services and telemetry exporters use local contracts or test doubles. These checks do not certify external accounts, data quality or production service levels.
- **Modules.** Each 3.0.0 module archive was installed separately, type-checked with strict TypeScript settings and loaded by Node and Bun. The modular archives are independent of the main candidate tarball.

## Feature commits

The feature links lead to executable examples in the test suite. Each pair is the original implementation and its immediately following test and guide commit. Additional fixes and stronger assertions appear later in Git history.

| ID | Version | Feature test | Implementation | Tests and guide |
| ---: | --- | --- | --- | --- |
| 91 | 2.7.0 | [Distributed Quota Ledger](../test/engine/shared-quota.spec.ts) | `01857ac` | `5126f8f` |
| 92 | 2.7.0 | [Distributed Concurrency Limiter](../test/engine/shared-pool.spec.ts) | `62dce6b` | `6a2d995` |
| 93 | 2.7.0 | [Distributed Circuit Breaker](../test/engine/shared-breaker.spec.ts) | `37d36f1` | `3088125` |
| 94 | 2.7.0 | [Distributed Idempotency](../test/engine/shared-idempotency.spec.ts) | `b2cb1f5` | `0aa3f99` |
| 95 | 2.7.0 | [Distributed Replay Protection](../test/engine/shared-replay.spec.ts) | `c29bc90` | `4bc623b` |
| 96 | 2.7.0 | [Distributed Retry Budget](../test/engine/shared-retry.spec.ts) | `93222ca` | `67cd929` |
| 97 | 2.7.0 | [Distributed AI Budget](../test/engine/shared-ai.spec.ts) | `343af36` | `59e97a8` |
| 98 | 2.7.0 | [Distributed Lease Management](../test/engine/leases.spec.ts) | `8ea22c5` | `07e06e8` |
| 99 | 2.7.0 | [Redis Cluster & Sentinel Support](../test/e2e/topology.spec.ts) | `edd87aa` | `221e36d` |
| 100 | 2.7.0 | [Storage Failure Policies](../test/engine/failure-policy.spec.ts) | `8d5da18` | `5fefddd` |
| 101 | 2.8.0 | [Sliding Window Log](../test/engine/sliding-log.spec.ts) | `04b3270` | `bb5f1c1` |
| 102 | 2.8.0 | [Sliding Window Counter](../test/engine/sliding-counter.spec.ts) | `7036750` | `db0c58e` |
| 103 | 2.8.0 | [Token Bucket](../test/engine/bucket.spec.ts) | `5b19efa` | `b127b09` |
| 104 | 2.8.0 | [Leaky Bucket](../test/engine/leaky-bucket.spec.ts) | `cda6ddc` | `3a966cd` |
| 105 | 2.8.0 | [GCRA Algorithm](../test/engine/gcra.spec.ts) | `4af584a` | `faf8fe0` |
| 106 | 2.8.0 | [Composite Rate Limiting](../test/engine/composite-rate.spec.ts) | `95e24d1` | `aec455b` |
| 107 | 2.8.0 | [Response-Based Charging](../test/engine/response-cost.spec.ts) | `deb454f` | `f5f21d8` |
| 108 | 2.8.0 | [Quota Borrowing](../test/engine/borrowing.spec.ts) | `40e8178` | `b4009db` |
| 109 | 2.9.0 | [Persistent Usage Ledger](../test/engine/journal.spec.ts) | `7c10618` | `8b13589` |
| 110 | 2.9.0 | [Transactional Outbox](../test/engine/outbox.spec.ts) | `f4b0b93` | `9234e53` |
| 111 | 2.9.0 | [Reliable Webhook Delivery](../test/engine/delivery.spec.ts) | `557a4a3` | `b2b3dfe` |
| 112 | 2.9.0 | [Signed Outbound Webhooks](../test/engine/webhook-signing.spec.ts) | `5dde054` | `f93ca9e` |
| 113 | 2.9.0 | [Dead Letter Queue](../test/engine/dead-letters.spec.ts) | `4afde3c` | `fdfe58f` |
| 114 | 2.9.0 | [Event Deduplication](../test/engine/inbox.spec.ts) | `3ef8bad` | `ccca17a` |
| 115 | 2.9.0 | [Usage Reconciliation](../test/engine/reconcile.spec.ts) | `4341bda` | `cf7faa5` |
| 116 | 2.9.0 | [State Snapshot & Restore](../test/engine/snapshots.spec.ts) | `0fc3191` | `79d7126` |
| 117 | 2.10.0 | [Adaptive Concurrency](../test/engine/adaptive-pool.spec.ts) | `33bd763` | `0bd5269` |
| 118 | 2.10.0 | [Gradient-Based Limiting](../test/engine/gradient.spec.ts) | `df64eaa` | `e9e2c96` |
| 119 | 2.10.0 | [Deadline Propagation](../test/engine/deadlines.spec.ts) | `60ae5cc` | `48433d7` |
| 120 | 2.10.0 | [Retry-After Awareness](../test/engine/retry-after.spec.ts) | `fcee889` | `f0bd062` |
| 121 | 2.10.0 | [Retry Storm Prevention](../test/engine/storm.spec.ts) | `3691b9b` | `6762b41` |
| 122 | 2.10.0 | [Fallback Chains](../test/engine/alternatives.spec.ts) | `06ae8e3` | `ac57463` |
| 123 | 2.10.0 | [Circuit Breaker Recovery Ramp](../test/engine/ramp.spec.ts) | `b53357a` | `9abaeef` |
| 124 | 2.10.0 | [Dependency-Aware Load Shedding](../test/engine/shedding.spec.ts) | `15c4ac5` | `3b62f20` |
| 125 | 2.11.0 | [Request Schema Enforcement](../test/e2e/schema-pipe.spec.ts) | `7304b90` | `0df78c4` |
| 126 | 2.11.0 | [Content-Type Enforcement](../test/engine/media.spec.ts) | `9f41781` | `70c3311` |
| 127 | 2.11.0 | [Multipart Upload Protection](../test/engine/multipart.spec.ts) | `1a9c3d4` | `21653d0` |
| 128 | 2.11.0 | [Decompression Protection](../test/engine/inflate.spec.ts) | `d0dd5e2` | `109cdf4` |
| 129 | 2.11.0 | [Sensitive Data Redaction](../test/engine/redaction.spec.ts) | `27801e5` | `0f3ef15` |
| 130 | 2.11.0 | [API Key Lifecycle Hooks](../test/engine/key-lifecycle.spec.ts) | `c61f568` | `f145b78` |
| 131 | 2.11.0 | [Session Concurrency Control](../test/engine/sessions.spec.ts) | `6b26f9a` | `98f542e` |
| 132 | 2.11.0 | [Outbound Request Policies](../test/engine/egress.spec.ts) | `5683d1f` | `21ef75f` |
| 133 | 2.12.0 | [Persistent Policy Repository](../test/engine/repository.spec.ts) | `db8f7fc` | `8dcb110` |
| 134 | 2.12.0 | [Policy Distribution](../test/engine/distribution.spec.ts) | `2508bce` | `e1fd699` |
| 135 | 2.12.0 | [Policy Diff](../test/engine/policy-diff.spec.ts) | `2a5849e` | `f6147d3` |
| 136 | 2.12.0 | [Approval Workflow](../test/engine/approvals.spec.ts) | `0722ed4` | `8273b36` |
| 137 | 2.12.0 | [Policy RBAC](../test/engine/policy-rbac.spec.ts) | `07726c2` | `2eab7da` |
| 138 | 2.12.0 | [Scheduled Policy Deployment](../test/engine/deployment-schedule.spec.ts) | `3d9ff87` | `054839f` |
| 139 | 2.12.0 | [Automatic Policy Rollback](../test/engine/policy-rollback.spec.ts) | `182c9f4` | `a53e33b` |
| 140 | 2.12.0 | [Configuration Drift Detection](../test/engine/policy-drift.spec.ts) | `d2cb40b` | `e8402ae` |
| 141 | 2.13.0 | [OpenTelemetry Metrics](../test/engine/otel-metrics.spec.ts) | `94dc190` | `2d587d3` |
| 142 | 2.13.0 | [OpenTelemetry Logs](../test/engine/otel-logs.spec.ts) | `c818a3c` | `ad94b81` |
| 143 | 2.13.0 | [Prometheus Exemplars](../test/engine/exemplars.spec.ts) | `4aced8c` | `4459180` |
| 144 | 2.13.0 | [High-Cardinality Protection](../test/engine/cardinality.spec.ts) | `de5edf2` | `687e494` |
| 145 | 2.13.0 | [Distributed Request Timeline](../test/engine/request-path.spec.ts) | `b7bd5a2` | `2cfe4e9` |
| 146 | 2.13.0 | [Incident Timeline](../test/engine/incident-history.spec.ts) | `357f6c8` | `95686cf` |
| 147 | 2.13.0 | [Persistent Audit Log](../test/engine/audit-trail.spec.ts) | `add2c8e` | `81f2bdc` |
| 148 | 2.13.0 | [Metric Exporter Health](../test/engine/export-health.spec.ts) | `6d38e9f` | `8c0c650` |
| 149 | 2.14.0 | [PostgreSQL Integration](../test/engine/postgres.spec.ts) | `ccf0941` | `7ce5101` |
| 150 | 2.14.0 | [MongoDB & Mongoose Integration](../test/engine/mongo.spec.ts) | `012790a` | `5fdb77d` |
| 151 | 2.14.0 | [Drizzle ORM Integration](../test/engine/drizzle.spec.ts) | `09a3e00` | `aab3637` |
| 152 | 2.14.0 | [Sequelize Integration](../test/engine/sequelize.spec.ts) | `70c4a7f` | `fcca97e` |
| 153 | 2.14.0 | [Query Fingerprinting](../test/engine/fingerprint.spec.ts) | `94a3a91` | `e1b52f1` |
| 154 | 2.14.0 | [N+1 Query Detection](../test/engine/repeated-queries.spec.ts) | `c57d9df` | `ab757d1` |
| 155 | 2.14.0 | [Transaction Budget](../test/engine/transaction-budget.spec.ts) | `f0d6cf2` | `a4ee35e` |
| 156 | 2.15.0 | [Kafka Consumer Lag Protection](../test/engine/kafka-lag.spec.ts) | `db3771b` | `09937d2` |
| 157 | 2.15.0 | [RabbitMQ Adaptive Prefetch](../test/engine/prefetch.spec.ts) | `4975839` | `35a1c8a` |
| 158 | 2.15.0 | [NATS JetStream Integration](../test/engine/jetstream.spec.ts) | `63c51c0` | `20dc21e` |
| 159 | 2.15.0 | [Poison Message Handling](../test/engine/poison.spec.ts) | `04b7aa6` | `1b437a8` |
| 160 | 2.15.0 | [Queue Backlog Protection](../test/engine/backlog.spec.ts) | `c7f3009` | `e841361` |
| 161 | 2.15.0 | [Producer Rate Limiting](../test/engine/producer.spec.ts) | `fb44ca6` | `34df5c0` |
| 162 | 2.15.0 | [Event Priority Scheduling](../test/engine/priority-events.spec.ts) | `0a4a80b` | `da95a2d` |
| 163 | 2.16.0 | [Centralized AI Gateway](../test/engine/gateway.spec.ts) | `b598a2e` | `26e3441` |
| 164 | 2.16.0 | [AI Request Routing](../test/engine/model-routing.spec.ts) | `f5bd430` | `abcc14d` |
| 165 | 2.16.0 | [Semantic Cache](../test/engine/semantic-cache.spec.ts) | `6f11529` | `9c3611f` |
| 166 | 2.16.0 | [Prompt Privacy Filter](../test/engine/prompt-privacy.spec.ts) | `0674875` | `f9ee891` |
| 167 | 2.16.0 | [Tool Permission Policies](../test/engine/tool-permissions.spec.ts) | `cab1074` | `c99a5f2` |
| 168 | 2.16.0 | [Agent Loop Detection](../test/engine/agent-loops.spec.ts) | `d083497` | `b6973dc` |
| 169 | 2.16.0 | [AI Usage Reconciliation](../test/engine/provider-usage.spec.ts) | `a73980d` | `fa8fc1e` |
| 170 | 2.17.0 | [Automatic Baseline Learning](../test/engine/route-baseline.spec.ts) | `d8c0da7` | `dd42f25` |
| 171 | 2.17.0 | [Seasonal Traffic Policies](../test/engine/seasonal-limits.spec.ts) | `ff92e1f` | `2fa0f2d` |
| 172 | 2.17.0 | [Automatic Policy Recommendations](../test/engine/recommendations.spec.ts) | `309c3de` | `dce3b29` |
| 173 | 2.17.0 | [Anomaly-Driven Protection](../test/engine/anomaly-response.spec.ts) | `0bd7ae3` | `2499785` |
| 174 | 2.17.0 | [Model Drift Detection](../test/engine/model-drift.spec.ts) | `31ddbcd` | `eb465c1` |
| 175 | 2.17.0 | [Feedback-Based Tuning](../test/engine/feedback-tuning.spec.ts) | `f82956a` | `ed7f7a1` |
| 176 | 2.18.0 | [Kubernetes Operator](../test/engine/operator.spec.ts) | `679091c` | `0ac9417` |
| 177 | 2.18.0 | [Custom Resource Definitions](../test/engine/policy-crd.spec.ts) | `d58da0e` | `35c9894` |
| 178 | 2.18.0 | [HPA Metrics Integration](../test/engine/hpa.spec.ts) | `53f2fd7` | `69696b4` |
| 179 | 2.18.0 | [KEDA Integration](../test/engine/keda.spec.ts) | `057b522` | `d6d1d06` |
| 180 | 2.18.0 | [Helm Chart](../test/engine/operator-chart.spec.ts) | `86b6013` | `906a8e3` |
| 181 | 2.19.0 | [VS Code Extension](../test/engine/vscode.spec.ts) | `f3acec8` | `29bd28b` |
| 182 | 2.19.0 | [WebStorm Integration](../test/engine/webstorm.spec.ts) | `426f2f9` | `f07935a` |
| 183 | 2.19.0 | [Policy Language Server](../test/e2e/policy-server.spec.ts) | `9715a0e` | `e68bc0c` |
| 184 | 2.19.0 | [GitHub Action](../test/engine/policy-action.spec.ts) | `0921772` | `add8a24` |
| 185 | 2.19.0 | [Interactive Policy Playground](../test/e2e/playground.spec.ts) | `a4a3438` | `a2471d8` |
| 186 | 3.0.0 | [Modular Package Architecture](../test/engine/modules.spec.ts) | `3c2e7a0` | `078991d` |
| 187 | 3.0.0 | [Official Plugin SDK](../test/engine/plugin-sdk.spec.ts) | `e804e6d` | `ff7b31b` |
| 188 | 3.0.0 | [Centralized Control Plane](../test/e2e/control-plane.spec.ts) | `982e105` | `2b7017f` |
| 189 | 3.0.0 | [Multi-Environment Management](../test/engine/promotion.spec.ts) | `cd5b815` | `7577f8a` |
| 190 | 3.0.0 | [Multi-Region Protection](../test/engine/regions.spec.ts) | `6e7fcc6` | `88f3f19` |
