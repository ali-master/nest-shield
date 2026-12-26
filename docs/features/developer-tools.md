# Developer experience

Medium priority.

## VS Code Extension

Open editors/vscode as a VS Code extension development folder or package it with `npx @vscode/vsce package --allow-missing-repository` and install the VSIX locally. The declarative extension associates nestshield.json with a schema for completions and validation. Type shield-timeout above an async TypeScript route for guidance and import Timeout from @usex/nest-shield. Run the CLI for semantic checks across rules.

## WebStorm Integration

For WebStorm projects, copy editors/vscode/schema.json into the same relative location and merge the NestShield map entry from editors/webstorm/jsonSchemas.xml into .idea/jsonSchemas.xml. Alternatively select the schema in Settings → Languages & Frameworks → Schemas and DTDs → JSON Schema Mappings for nestshield.json. Place NestShield.xml in the IDE configuration templates directory while closed and restart. Expand shieldtimeout in TypeScript with Tab and import Timeout.

## Policy Language Server

Configure a language client to run `nestshield-lsp --stdio` only for NestShield JSON or YAML policy documents. Full-document synchronization validates rule conflicts on open and edit. Diagnostics are anchored at the start of the document. Completion lists policy keys. The server reads document content from the client and never writes workspace files.
