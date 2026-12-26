# Testing, setup and migration

Make policies reproducible under test, then automate diagnosis, installation, linting and migration.

## Policy testing kit

Start with `const f = policyFixture({rules: [{id: "api", by: ["user"], limit: 1, period: 1000}]}, 0)`. Call `f.request({user: "u1"})` twice, then `f.advance(1000)` and repeat. The results are true, false and true. Optional units default to one. Invalid policies or subjects still throw.

The fixture owns a PolicyBook, QuotaLedger and PolicyRuntime. Revisions, overrides, ledger forks and runtime timestamps use f.now(). Pass an epoch start for calendar tests. The clock moves forward in whole milliseconds without changing global timers. Use a fresh fixture to reset state.

## Chaos engineering

In a test create `const invoke = faultSequence([{error: new Error("offline")}, {delayMs: 25}, {}])`. Replace the test dependency call with `await invoke(() => fakeStore.read(), signal)`. Each invocation claims one step before waiting. A delay precedes its optional error. Failed steps never call the dependency. Exhausted plans pass through.

Delays use real Node timers and honor both caller and enclosing Shield cancellation. An already aborted call consumes no step. The dependency controls cancellation once it starts. Keep this helper scoped to isolated test doubles.
