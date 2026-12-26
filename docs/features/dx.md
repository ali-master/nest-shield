# 3.11.0 · Developer Experience

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Derive fixtures from a route

```js
import { importProtection, policyTypes, policyTests } from "@usex/nest-shield"

const spec = { paths: { "/items": { get: { operationId: "listItems" } } } }
const policy = importProtection(spec, 20, 1000).get("GET /items")
const declarations = policyTypes(policy)
const tests = policyTests(policy)
if (!declarations.includes("listItems") || !tests.includes("listItems")) {
  throw new Error("Missing generated case")
}
```

## 273. Policy Type Generation

Write the string returned by policyTypes(document) to a generated .d.ts file. Import RuleId and SubjectKey as types in application code. Regenerate when policy revisions change. Invalid documents fail before output.

[Executable example](../../test/engine/policy-types.spec.ts)

## 274. OpenAPI Policy Importer

Pass a dereferenced OpenAPI paths object, default limit and periodMs to importProtection. Each method and path gets a starter policy keyed by operation and IP. A numeric x-rate-limit overrides the default. Review generated fallback IDs and identity assumptions before applying.

[Executable example](../../test/engine/openapi-import.spec.ts)

## 275. Policy Unit Test Generator

Save policyTests(document) as a .test.mjs file in a consumer with Nest Shield installed. Execute with node --test. The generated cases fill each fresh rule to its ceiling and verify rejection of one extra unit. A combined case exercises the tightest rule with a fixed clock.

[Executable example](../../test/engine/generate-tests.spec.ts)

## 276. Protection Testcontainers

Install testcontainers as a development dependency. Call `await startTestService(GenericContainer, "redis")` with Docker available. Other choices are postgres, rabbitmq and nats. Connect to the returned host and mapped port. PostgreSQL uses user postgres and the returned random password. Await stop in finally.

[Executable example](../../test/engine/test-services.spec.ts)

## 277. Framework Migration Codemods

Pass TypeScript source to migrateThrottle and review the returned code and plan before saving. Only literal default @nestjs/throttler rules with whole-second durations change. Dynamic rules and SkipThrottle remain untouched. Remove unused imports after review and verify tracking keys, guard setup and window semantics.

[Executable example](../../test/e2e/codemod.spec.ts)

## 278. Performance Regression CI

The performance workflow benchmarks base and pull request commits on one runner. It compares median quota latency, derived throughput and process RSS with a 25% tolerance. Run node scripts/performance.mjs locally after building. Compare repeated runs before interpreting changes on noisy runners.

[Executable example](../../test/engine/perf-check.spec.ts)
