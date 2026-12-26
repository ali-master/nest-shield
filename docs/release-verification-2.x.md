# Local release checks for 2.1.0 through 2.6.0

All 46 [roadmap](../ROADMAP.md#priorities-after-200) items have separate implementation and test commits. Each test commit includes its guide and checklist entry. The table follows delivery priority. The test counts are cumulative across releases.

| Candidate | Commit | Features | Tests passed | Nest consumer runs | Tarball files |
| --- | --- | ---: | ---: | ---: | ---: |
| [2.1.0](features/abuse.md) | `91ffb09` | 10 | 350 | 12 | 348 |
| [2.2.0](features/traffic.md) | `af436c9` | 8 | 358 | 12 | 365 |
| [2.3.0](features/dependencies.md) | `e3bee8e` | 8 | 366 | 12 | 382 |
| [2.4.0](features/workers.md) | `a065478` | 4 | 373 | 12 | 391 |
| [2.5.0](features/operations.md) | `f82a0d0` | 7 | 380 | 12 | 404 |
| [2.6.0](features/tooling.md) | `016fde0` | 9 | 393 | 12 | 427 |

## What was checked

- Built and typechecked the library and playground. Ran lint and the test suite with dedicated Redis 8 and Memcached 1.6 containers. Inspected package contents, declarations and feature guides.
- Set each candidate version in an isolated copy. Installed the tarball in standalone projects and in Nest 10, 11 and 12 projects using Express or Fastify. Ran each consumer on Node.js 26.13.0 and Bun 1.5.0. The suite exercised ESM, CommonJS and HTTP admission.
- For 2.4.0, packaging ran before the TypeORM test dependencies were moved into their feature commit. Only the lockfile changed between the tested candidate and the listed revision. A clean install and all 373 tests passed on the listed revision.
- For 2.6.0, ran a clean install, exercised the CLI, ran Nest CLI 12.1.0 against a temporary project and verified repeated setup preserved the existing module. Tested the packed Prisma extension with Prisma Client 7.10.1 and SQLite on Node.js 24.24.0, including raw SQL, model operations and rejection at capacity.
- The follow-up commits through `cef92ba` only change tests. They strengthen deadline and readiness assertions, type the mocks and let the doctor test run without a previous build. All 393 tests in 84 files passed again without a dist directory. The final lint run reported 178 warnings in unchanged files and none in changed files. The local npm audit reported zero known vulnerabilities.

## Integration limits

BullMQ ran against Redis. TypeORM used SQL.js. The messaging tests used Nest's Kafka, RabbitMQ, NATS and TCP contexts without connecting to external message brokers. CAPTCHA and geolocation use application-supplied providers. Local counters, queues, histories and health samples are process-scoped. Validate production topology, retry behavior, provider credentials and policy thresholds in the target application.

## Publication

These are local release candidates. The tracked version stays at 1.0.0 until the release workflow bumps it. Prepare each release from its listed checkpoint, include applicable follow-up fixes, update both manifests and repeat the [release checks](../.release-it.json) before publishing. Release the versions in order.

## Feature commits

| Candidate | ID | Feature | Implementation | Tests and guide |
| --- | ---: | --- | --- | --- |
| 2.1.0 | 21 | Idempotency protection | `4579cf1` | `d2b43af` |
| 2.1.0 | 28 | Request size protection | `8fd2c31` | `ee8a371` |
| 2.1.0 | 22 | Replay protection | `62e8d7d` | `a96a603` |
| 2.1.0 | 29 | Webhook protection | `af1a688` | `20aa783` |
| 2.1.0 | 24 | Brute force protection | `07379db` | `27f5d93` |
| 2.1.0 | 26 | Progressive penalties | `dfc1dfd` | `2f1cfe3` |
| 2.1.0 | 25 | IP reputation | `6ba923e` | `f6ba037` |
| 2.1.0 | 23 | Bot detection | `83daa51` | `bab3cb5` |
| 2.1.0 | 30 | Risk-based protection | `5c619f0` | `9802151` |
| 2.1.0 | 27 | Adaptive CAPTCHA | `77c4e46` | `aeaf8cf` |
| 2.2.0 | 07 | Concurrency limiting | `32f62ae` | `ee90a36` |
| 2.2.0 | 06 | Fair queuing | `fefdcfd` | `ca00f0c` |
| 2.2.0 | 20 | Backpressure management | `33907ac` | `26e711c` |
| 2.2.0 | 05 | Burst control | `3e3e5e8` | `78eec5d` |
| 2.2.0 | 04 | Dynamic rate limiting | `ae28a0a` | `0835c00` |
| 2.2.0 | 08 | Scheduled policies | `52f536e` | `ef244be` |
| 2.2.0 | 09 | Bandwidth limiting | `19eb69c` | `692b24d` |
| 2.2.0 | 10 | Geo-based policies | `ec4224d` | `33d37df` |
| 2.3.0 | 19 | Dependency health tracking | `a5fe670` | `93eb122` |
| 2.3.0 | 17 | Graceful degradation | `92cf98d` | `7ab2d8d` |
| 2.3.0 | 18 | Stale fallback | `a6197fd` | `422afc2` |
| 2.3.0 | 15 | Request hedging | `8b80fbd` | `3b4823f` |
| 2.3.0 | 57 | Fetch | `66a5349` | `2f1d80d` |
| 2.3.0 | 56 | Axios | `0e85966` | `923d428` |
| 2.3.0 | 62 | Server-sent events | `334732e` | `e332f7b` |
| 2.3.0 | 60 | NestJS Terminus | `20e7ef9` | `e4be033` |
| 2.4.0 | 54 | NestJS microservices | `e345cce` | `43880b9` |
| 2.4.0 | 55 | BullMQ | `e26beea` | `2a2e238` |
| 2.4.0 | 58 | Prisma | `1dc5b8e` | `50be41f` |
| 2.4.0 | 59 | TypeORM | `ead0d9a` | `44c3d95` |
| 2.5.0 | 44 | SLO and error budgets | `b3156d1` | `56319a4` |
| 2.5.0 | 45 | Traffic heatmap | `ace3792` | `8e3faa7` |
| 2.5.0 | 47 | Live request inspector | `862c570` | `b77d40e` |
| 2.5.0 | 50 | Alert correlation | `6d20783` | `23bfd17` |
| 2.5.0 | 46 | Root cause analysis | `aab46cb` | `1030da8` |
| 2.5.0 | 48 | Capacity forecasting | `f39dc19` | `2a75814` |
| 2.5.0 | 49 | Cost analytics | `2d1200b` | `7822339` |
| 2.6.0 | 83 | Policy testing kit | `7f32400` | `9cc23ac` |
| 2.6.0 | 84 | Chaos engineering | `b036b48` | `200a852` |
| 2.6.0 | 85 | Traffic replay | `ffbc616` | `bd7f072` |
| 2.6.0 | 86 | Benchmark suite | `f07e250` | `ef02cdf` |
| 2.6.0 | 81 | Shield Doctor | `d5fb61d` | `33bac83` |
| 2.6.0 | 79 | NestShield CLI | `faca6e0` | `faa00dc` |
| 2.6.0 | 80 | NestJS schematics | `a3a83c3` | `51c9b9c` |
| 2.6.0 | 87 | ESLint plugin | `b4b78cc` | `c4f02ce` |
| 2.6.0 | 88 | Migration assistant | `67a02e0` | `a5a8f2e` |
