# API security

High priority.

## Request Schema Enforcement

Use `@Body(new ShieldSchemaPipe(z.strictObject({id: z.string()})))` with Nest controllers. Query and Param pipes work the same way. Async refinements and transformations run before the handler receives data. Invalid input returns HTTP 400 without echoing fields. Limit body size before parsing.
