# Modular architecture and control plane

Strategic priority.

## Modular Package Architecture

Run `npm run pack:modules` after installing the repository. The command builds from the same sources and produces ESM tarballs with declarations in dist/modules. Install a tarball path with npm install. @usex/nest-shield-engine exposes the standalone engine, and @usex/nest-shield-policies exposes validation, simulation, ledgers and policy diffs with only Zod and YAML. Both use Node as specified by the main package. Use one entry point per application for class identity. The original package and its subpaths remain supported. This command never publishes.
