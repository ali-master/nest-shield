# Developer experience

Medium priority.

## VS Code Extension

Open editors/vscode as a VS Code extension development folder or package it with `npx @vscode/vsce package --allow-missing-repository` and install the VSIX locally. The declarative extension associates nestshield.json with a schema for completions and validation. Type shield-timeout above an async TypeScript route for guidance and import Timeout from @usex/nest-shield. Run the CLI for semantic checks across rules.

## WebStorm Integration

For WebStorm projects, copy editors/vscode/schema.json into the same relative location and merge the NestShield map entry from editors/webstorm/jsonSchemas.xml into .idea/jsonSchemas.xml. Alternatively select the schema in Settings → Languages & Frameworks → Schemas and DTDs → JSON Schema Mappings for nestshield.json. Place NestShield.xml in the IDE configuration templates directory while closed and restart. Expand shieldtimeout in TypeScript with Tab and import Timeout.

## Policy Language Server

Configure a language client to run `nestshield-lsp --stdio` only for NestShield JSON or YAML policy documents. Full-document synchronization validates rule conflicts on open and edit. Diagnostics are anchored at the start of the document. Completion lists policy keys. The server reads document content from the client and never writes workspace files.

## GitHub Action

In pull_request jobs install the locked library with Node 24, then use `ali-master/nest-shield/actions/check-policy@<reviewed-commit>` with baseline, candidate and traffic relative JSON paths. Supply a trusted baseline from the base revision. Traffic is an array like `[{"subject":{"user":"a"},"units":1}]`. The composite action uses the workspace installation of @usex/nest-shield 2.19 or later. Each policy starts with empty counters and a shared instant. Up to 500 requests and 20,000 total rule checks are permitted. New denials fail by default. Use read-only permissions and no secrets.

## Interactive Policy Playground

Open Policy studio, change a rule, enter JSON sample traffic under Test draft and select Compare policies. The preview reports both admission counts and newly denied requests. Use synthetic subjects for every referenced dimension. Simulation uses fresh counters and never publishes, charges usage or modifies the decision timeline. A stale base revision requires reload. The endpoint requires edit permission and the existing edit header.
