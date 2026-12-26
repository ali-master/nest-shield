# 3.11.0 · Developer Experience

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 273. Policy Type Generation

Write the string returned by policyTypes(document) to a generated .d.ts file. Import RuleId and SubjectKey as types in application code. Regenerate when policy revisions change. Invalid documents fail before output.

[Executable example](../../test/engine/policy-types.spec.ts)

## 274. OpenAPI Policy Importer

Pass a dereferenced OpenAPI paths object, default limit and periodMs to importProtection. Each method and path gets a starter policy keyed by operation and IP. A numeric x-rate-limit overrides the default. Review generated fallback IDs and identity assumptions before applying.

[Executable example](../../test/engine/openapi-import.spec.ts)
