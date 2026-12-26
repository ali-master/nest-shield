# Testing, setup and migration

Make policies reproducible under test, then automate diagnosis, installation, linting and migration.

## Policy testing kit

Start with `const f = policyFixture({rules: [{id: "api", by: ["user"], limit: 1, period: 1000}]}, 0)`. Call `f.request({user: "u1"})` twice, then `f.advance(1000)` and repeat. The results are true, false and true. Optional units default to one. Invalid policies or subjects still throw.

The fixture owns a PolicyBook, QuotaLedger and PolicyRuntime. Revisions, overrides, ledger forks and runtime timestamps use f.now(). Pass an epoch start for calendar tests. The clock moves forward in whole milliseconds without changing global timers. Use a fresh fixture to reset state.

## Chaos engineering

In a test create `const invoke = faultSequence([{error: new Error("offline")}, {delayMs: 25}, {}])`. Replace the test dependency call with `await invoke(() => fakeStore.read(), signal)`. Each invocation claims one step before waiting. A delay precedes its optional error. Failed steps never call the dependency. Exhausted plans pass through.

Delays use real Node timers and honor both caller and enclosing Shield cancellation. An already aborted call consumes no step. The dependency controls cancellation once it starts. Keep this helper scoped to isolated test doubles.

## Traffic replay

Use `replayTraffic(current, candidate, [{at: 1000, subject: {user: 1}, units: 2}])` with two PolicyDocuments. Replace every identity with a stable, synthetic nonnegative integer before exporting. Use one mapping per dimension across the trace. Raw strings, extra fields, negative timestamps, decreasing time, invalid units and traces over 100,000 rows are rejected.

Both policies start with empty isolated ledgers. Equal timestamps preserve input order. Each output contains only at, current and candidate admission booleans and changed. Existing usage and external overrides are excluded. Use millisecond epoch timestamps when calendar boundaries matter.

## Benchmark suite

Run `console.table(benchmarkProtection(10000))` from the standalone package on an idle Node host. Each case warms up for 100 calls and measures 1–1,000,000 iterations (default 10,000) with the high-resolution monotonic clock. Cases cover one fixed-window key, acquire/release, a single quota rule and parsing a small JSON payload.

nsPerOp is the measured mean. overheadNs subtracts a property-read baseline and may be negative due to measurement noise. Repeat under the same runtime and compare medians. These synchronous microbenchmarks block the event loop, exclude network I/O and do not predict production throughput.

## Shield Doctor

Call `shieldDoctor(projectRoot, policy)` from the main package for a Nest application. The returned object has ok and an issues array. Install unresolved packages, align Nest core and common on a supported major (10–12) and validate the policy with validatePolicy for detailed rule diagnostics.

The doctor resolves the Nest integration dependencies from the project directory and parses version metadata without importing the application. It checks quota schema and conflicts without printing policy contents. It does not test adapter connectivity, individual peer version ranges or provider wiring. Standalone-only applications can use validatePolicy directly.

## NestShield CLI

Install the package locally and run the following from the project directory.

```sh
npx nestshield init
npx nestshield inspect
npx nestshield doctor
npx nestshield benchmark 10000
```

init creates nestshield.json with a 100 per minute user quota and refuses to replace existing files. Pass a JSON file path after init, inspect or doctor to override the default. Inspect validates and summarizes the rules. Doctor also checks installed Nest dependencies. Benchmark accepts an iteration count. Output is JSON on stdout and invalid commands or failed checks exit nonzero. Load the policy explicitly with validatePolicy and map a trusted user identity before enforcing it.

## NestJS schematics

Run `nest add @usex/nest-shield` from the Nest project root. With the package already installed use `nest add @usex/nest-shield --skip-install`. The nest-add schematic reads the configured sourceRoot (default src), patches a named exported AppModule with literal @Module metadata and creates nestshield.json if absent. Existing imports and policy files are preserved.

Registration starts with global.enabled set to false so installation cannot immediately block traffic. Install the integration peers listed by doctor, review defaults and enable protection explicitly. The JSON file is a policy template for a separate PolicyGuard. Dynamic imports metadata, aliased modules or alternative bootstrap layouts require manual setup.

## ESLint plugin

Register the plugin in an ESLint flat configuration that already parses TypeScript decorators.

```js
import shield from "@usex/nest-shield/eslint";
export default [{
  plugins: { shield },
  rules: { "shield/valid-decorators": "error" }
}];
```

The rule follows named imports and aliases from the main and decorators entry points. It checks literal RateLimit points, duration and cost, Timeout bounds and BypassShield arguments. Zero points is valid. Dynamic values, namespace imports and re-exports require runtime validation. ESLint and a decorator-aware parser belong in the consuming project's development dependencies.

## Migration assistant

Run `npx nestshield migrate src/orders.controller.ts` per file. The command parses TypeScript locally without executing or overwriting it. It reports source lines and replacement suggestions as JSON. Exit 0 means no manual findings, 2 means review required, and 1 means invalid input. An empty plan means no recognized imports or decorators.

For a named import of Throttle (including aliases), `@Throttle({default: {limit: 10, ttl: 60000}})` suggests `@RateLimit({points: 10, duration: 60})`. Import RateLimit from @usex/nest-shield and register ShieldModule. Review user keys, distributed storage, headers and block durations before removing the old guard. Verify admission and rejection responses in staging. Only static whole-second default rules qualify. SkipThrottle, named windows, dynamic values, namespaces and module setup require manual review. BypassShield has broader scope.
