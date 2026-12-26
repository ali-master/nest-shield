# 3.11.0 · Developer Experience

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 273. Policy Type Generation

Write the string returned by policyTypes(document) to a generated .d.ts file. Import RuleId and SubjectKey as types in application code. Regenerate when policy revisions change. Invalid documents fail before output.

[Executable example](../../test/engine/policy-types.spec.ts)
