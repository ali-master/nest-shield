# API security

High priority.

## Request Schema Enforcement

Use `@Body(new ShieldSchemaPipe(z.strictObject({id: z.string()})))` with Nest controllers. Query and Param pipes work the same way. Async refinements and transformations run before the handler receives data. Invalid input returns HTTP 400 without echoing fields. Limit body size before parsing.

## Content-Type Enforcement

Run `enforceMediaType(header, rawBody, {"application/json": jsonPayload})` before deserialization. Supply one lower-case contract per allowed MIME type. Parameters do not select a parser. JSON accepts only valid UTF-8 JSON. Add a content validator for each binary format. Reject duplicate headers at ingress and map unsupported payloads to 415.

## Multipart Upload Protection

Construct `new MultipartBudget({files:2,fields:8,fileBytes:4096,totalBytes:8192})` per request. At each file start, retain the returned `budget.file()` callback and call it on every chunk before writing. Call `field(Buffer.byteLength(value))` once per field. Abort the parser and remove partial files on rejection. Totals cover part payloads. Limit framing and headers at the HTTP layer.

## Decompression Protection

Call `await decodeBody(raw, "gzip", 1048576, 20)` before parsing. The decoder stops at the smaller of one MiB and twenty times the compressed length. Supports a single gzip, deflate or br encoding. Enforce an ingress cap on the compressed buffer and disable earlier automatic inflation. Reject malformed or oversized data without retrying.

## Sensitive Data Redaction

Call `redactAttributes(attributes, ["email"])` before forwarding structured JSON to a logger, span or report. It copies nested fields and arrays, ignoring case, spaces, hyphens and underscores when matching keys. Cyclic references, repeated objects and excess depth are removed. Free text and arbitrary user-defined keys need a separate allowlist.

## API Key Lifecycle Hooks

Use `await authorizeKey(credential, provider.verify, notifyRotation)` with a verifier that authenticates the raw credential and returns trusted metadata or null. Millisecond timestamps are exclusive deadlines. A future replacedAt invokes the optional hook with the subject only. At cutover the old key is denied. Provider failures propagate. Never log the credential.

## Session Concurrency Control

Create `new SessionLimit(state, 3, 900000)` on each replica. Call `change(userId, opaqueSessionId, "open")` after authentication, renew on validated activity and close on logout. False means no slot or a missing session. Renewal never recreates a logged-out session. Use consistent settings and store opaque identifiers instead of bearer tokens.

## Outbound Request Policies

Use `await outboundGet(url, ["https://api.example"], 1)` for credential-free HTTPS GETs. Each hop must match a canonical trusted origin including any non-default port. Default redirect count is zero. Custom fetch implementations must honor manual redirects. Enforce IP and DNS restrictions at a trusted egress proxy and limit response bytes separately.
