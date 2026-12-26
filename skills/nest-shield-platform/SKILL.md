---
name: nest-shield-platform
description: "Use NestShield without NestJS, choose the engine, policies or plugin SDK package, register a plugin, or connect a non-Nest Express, Fastify, Hono, Elysia, edge or sidecar host. Use for ESM import and package-boundary issues."
---

# NestShield Packages and Adapters

## Resolve the installed boundary

Read the host's lockfile and installed exports. Decide whether this is Nest running on an HTTP adapter or a native framework app. Use `ShieldModule` only for Nest. For plain hosts choose a public ESM entry, keep one owner of each stateful instance and test the resulting tarball from an independent consumer.

Use [Package boundaries and adapters](references/platform.md) before installing packages or translating a gate. The development workspace can share the manifest version of an older registry build. Local package names and files alone do not prove availability on npm.

Prove the selected entry resolves without unrelated peers. Check both rejection and admission at the framework boundary. Verify that handler exceptions reach the normal error path and teardown closes owned resources.

## Check the contract

```ts
import assert from "node:assert/strict"
import { PluginRegistry } from "@usex/nest-shield/standalone"

const registry = new PluginRegistry()
registry.register({
  apiVersion: 1, name: "positive", kind: "policy",
  implementation: { allow: value => typeof value === "number" && value > 0 }
})
assert.equal(await registry.resolve("policy", "positive").allow(-1), false)
await registry.unregister("positive")
assert.throws(() => registry.resolve("policy", "positive"))
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
