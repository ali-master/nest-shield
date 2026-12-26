# Modular architecture and control plane

Strategic priority.

## Modular Package Architecture

Run `npm run pack:modules` after installing the repository. The command builds from the same sources and produces ESM tarballs with declarations in packages/dist. Install a tarball path with npm install. @usex/nest-shield-engine exposes the standalone engine, and @usex/nest-shield-policies exposes validation, simulation, ledgers and policy diffs with only Zod and YAML. Both use Node as specified by the main package. Use one entry point per application for class identity. The original package and its subpaths remain supported. This command never publishes.

## Official Plugin SDK

Use @usex/nest-shield-plugin-sdk or the root PluginRegistry. Register a trusted in-process object such as `{apiVersion:1,name:"rules",kind:"policy",implementation:{allow: input => input !== null}}`. Resolve with `registry.resolve("policy","rules")`. The adapter, detector, policy and integration contracts are typed by kind. Duplicate names reject. Unregister removes visibility before awaiting disposal. Coordinate in-flight tasks first. Plugins run with host privileges.

After packing, run `SHIELD_TEST_BUN=1 node scripts/check-modules.mjs` to install each artifact in its own temporary consumer, check strict declaration resolution and import from Node and Bun.

## Centralized Control Plane

Import `ShieldControlModule.register({targets, authenticate})` in a private Nest application. Each target supplies service, environment, a PolicyChannel with its own repository name, and a Map of roles to grants. Resolve authenticate from a verified server session to {id, roles} or null. Use same-origin access and require read for dashboard visibility. Keep other credentials and Redis private.

```ts
const grants = new Map<string, PolicyGrant[]>([
  ["editor", ["read", "edit"]],
  ["reviewer", ["read", "approve"]],
  ["operator", ["read", "publish"]],
])
const targets = ["staging", "production"].map(environment => ({
  service: "orders", environment, grants,
  channel: new PolicyChannel(new PolicyRepository(state, "orders-" + environment)),
}))
```

Open /shield/control. Choose a target, enter an unused positive revision number and save the JSON draft. A different reviewer loads and approves it. A publisher activates it against the displayed generation. Refresh after conflicts. Each service still polls its channel to install the approved document.

## Multi-Environment Management

Construct `new EnvironmentPipeline([dev, staging, production])` from ordered PolicyChannels for one service. From an authorized promotion worker call `promote("orders-dev", "orders-staging", sourceGeneration, targetVersion, actor)` using repository names. This snapshots the selected source and writes a new immutable draft only in the next environment. Record the returned provenance. A subsequent source change does not alter the draft. Require independent target review and explicit publication.

## Multi-Region Protection

Instantiate `new RegionalProtection(state, "east", limits)` in each region. Use one dedicated Redis namespace per service, one authoritative writable backend and identical global limits. Call `run(tenant, units, signal => task(signal))`. The two slot limits apply service-wide and per region. Unit windows are per tenant globally and per tenant within a region. Quota charges are atomic and retained on task failure. Storage errors deny admission. Set leaseMs above normal inter-region latency and stop work on abort. This design trades partition availability for shared coordination. It does not merge divergent Redis primaries.
