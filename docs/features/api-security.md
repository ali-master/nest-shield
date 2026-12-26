# API security

High priority.

## Request Schema Enforcement

Use `@Body(new ShieldSchemaPipe(z.strictObject({id: z.string()})))` with Nest controllers. Query and Param pipes work the same way. Async refinements and transformations run before the handler receives data. Invalid input returns HTTP 400 without echoing fields. Limit body size before parsing.

## Content-Type Enforcement

Run `enforceMediaType(header, rawBody, {"application/json": jsonPayload})` before deserialization. Supply one lower-case contract per allowed MIME type. Parameters do not select a parser. JSON accepts only valid UTF-8 JSON. Add a content validator for each binary format. Reject duplicate headers at ingress and map unsupported payloads to 415.
