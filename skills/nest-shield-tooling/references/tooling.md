# Migration and verification workflow

## CLI and configuration

In the consumer root run the installed `nestshield doctor` or `nestshield inspect` with the intended JSON file. `nestshield init` writes a starter document and refuses to replace an existing file. Review any Nest schematic changes, including imports and providers. The Nest add schematic starts with global enforcement disabled. Do not silently change a live traffic policy.

- `nestshield migrate src/orders.controller.ts` analyzes code without running it. Convert literal default limits only when the millisecond TTL is a whole number of seconds. For example, 60000 ms becomes duration 60. Compare key extraction and effective guard order. Preserve aliases. Review named rules, expressions, custom trackers and fractional durations manually. SkipThrottle and BypassShield have different scopes.
- Use `@usex/nest-shield/eslint` with the consumer's flat configuration. Restrict `nestshield-lsp --stdio` to Shield documents. VS Code schema mapping and WebStorm templates help editing. Run semantic validation for cross-rule conflicts.
- Compare a trusted baseline and candidate using `replayTraffic` with ordered, anonymized subjects and timestamps. Inject test failures with `faultSequence`. The repository action under actions/check-policy requires a trusted baseline and bounded traffic fixtures. Pin the reviewed action revision. `PolicyDashboardModule` and the interactive playground need separate access control.

## Performance

Use `nestshield benchmark 10000` or `benchmarkProtection` on matched runtimes and warmed-up workloads. Compare per-case time, throughput and process memory over repeated runs. Report runtime, hardware, sample size and dispersion. In-process timings cannot predict an external database's latency.

## Development tools

Check the **3.11.0** exports before calling `policyTypes`, `importProtection`, `policyTests`, `startTestService`, `migrateThrottle` or `performanceRegressions`. Review generated OpenAPI keys and trusted subject fields before enforcement. The generated Node tests require the main package. Pass GenericContainer from the host's testcontainers package and always stop the instance in finally. Review codemod output and import changes rather than overwriting the source blindly.

The separately packed **4.0.0** CLI uses the `shield-policy` binary for types, tests and openapi. Keep it distinct from the main package's nestshield executable.
