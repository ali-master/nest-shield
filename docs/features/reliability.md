# 3.3.0 · Production Reliability

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 211. Last Known Good Policy

Initialize `new LastGoodPolicy(maxAgeMs)` with await refresh(load) before serving requests. Serialize refresh calls. A failed refresh returns fresh=false and the error while the prior compiled book is valid. Cold start and stale reads fail closed. Restart requires another successful refresh.

[Executable example](../../test/engine/last-good.spec.ts)
