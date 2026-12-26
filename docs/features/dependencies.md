# Dependency resilience and HTTP clients

Use dependency health to shed optional work, serve stale reads and control outbound calls and long-lived responses.

## Dependency health tracking

The engine helpers are available from the package root and `/standalone`. Nest-specific adapters are imported from the root. Keep monitors and limits shared across requests in the same process.

```ts
import { DependencyHealth } from "@usex/nest-shield/standalone";
const health = new DependencyHealth({ search: ["index"], index: ["database"] }, 20, 0.5);
health.record("database", false);
const state = health.snapshot();
```

Record one boolean result per call or probe. The latest 20 results per dependency determine its own status. At least 50% failures marks it down, including the first failed sample. Unobserved services remain unknown. `affectedBy` lists unhealthy transitive dependencies separately. Cycles are supported. Samples are count-based and do not expire on inactivity, so keep probes current.
