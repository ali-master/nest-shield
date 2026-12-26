# NestShield changelog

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
