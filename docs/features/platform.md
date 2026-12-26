# Modular architecture and control plane

Strategic priority.

## Modular Package Architecture

Run `npm run pack:modules` after installing the repository. The command builds from the same sources and produces ESM tarballs with declarations in packages/dist. Install a tarball path with npm install. @usex/nest-shield-engine exposes the standalone engine, and @usex/nest-shield-policies exposes validation, simulation, ledgers and policy diffs with only Zod and YAML. Both use Node as specified by the main package. Use one entry point per application for class identity. The original package and its subpaths remain supported. This command never publishes.

## Official Plugin SDK

Use @usex/nest-shield-plugin-sdk or the root PluginRegistry. Register a trusted in-process object such as `{apiVersion:1,name:"rules",kind:"policy",implementation:{allow: input => input !== null}}`. Resolve with `registry.resolve("policy","rules")`. The adapter, detector, policy and integration contracts are typed by kind. Duplicate names reject. Unregister removes visibility before awaiting disposal. Coordinate in-flight tasks first. Plugins run with host privileges.

After packing, run `SHIELD_TEST_BUN=1 node scripts/check-modules.mjs` to install each artifact in its own temporary consumer, check strict declaration resolution and import from Node and Bun.
