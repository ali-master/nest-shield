# 3.4.0 · Advanced API Security

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Derive a key at ingress

```js
import { clientAddress, subnetKey, uniqueQuery, canonicalRequest } from "@usex/nest-shield"

const ip = clientAddress("10.0.0.1", "192.0.2.3", ["10.0.0.1/32"])
const query = "sort=asc&page=1"
uniqueQuery(query)
const key = JSON.stringify(["GET", subnetKey(ip), canonicalRequest("/orders?" + query, {})])
if (!key.includes("192.0.2.0/24")) throw new Error("Unexpected network")
```

## 219. Trusted Proxy Resolution

Pass the socket peer, raw X-Forwarded-For and explicit proxy CIDRs to clientAddress. It walks right to left until the first untrusted peer and collapses mapped IPv4 addresses. Reject malformed trusted hops. Configure ingress to replace incoming forwarding headers. See [Express proxy guidance](https://expressjs.com/en/guide/behind-proxies.html).

[Executable example](../../test/engine/trusted-proxy.spec.ts)

## 220. IP Subnet Rate Limiting

Use `limiter.consume(subnetKey(clientAddress(...)))` for aggregate controls. Prefix lengths default to IPv4 /24 and IPv6 /64. Configure both explicitly when many unrelated clients share a network. Mapped addresses follow IPv4 rules.

[Executable example](../../test/engine/subnet.spec.ts)

## 221. Request Normalization

Use canonicalRequest(relativePath, headers, lowercaseVary) to key routes that follow URL parsing rules. Include method and authenticated identity separately. Query names are sorted and repeated values preserve order. Vary only on headers you can safely persist. Avoid this transformation for raw signed URLs.

[Executable example](../../test/engine/normalize-request.spec.ts)

## 222. HTTP Parameter Pollution Protection

Pass the raw query string to uniqueQuery before a framework collapses duplicate values. The returned Map stores arrays. Allow repeated names explicitly and use the same parsed values in authorization and handlers. Nested bracket syntax is unsupported.

[Executable example](../../test/engine/unique-query.spec.ts)

## 223. JSON Complexity Protection

Call jsonComplexity(parsedBody, limits) immediately after JSON parsing. The root counts as depth one. Object keys and nodes are global, array length is per array. Also set a transport byte limit before parsing. The traversal uses an explicit stack.

[Executable example](../../test/engine/json-limits.spec.ts)

## 224. GraphQL Persisted Query Enforcement

Pre-register exact GraphQL documents keyed by their lowercase SHA-256 digest. Execute only the string returned by persistedQuery(registry, hash, optionalDocument). Unknown hashes and mismatched documents fail. Check variables, operation names and authorization separately.

[Executable example](../../test/engine/persisted-query.spec.ts)

## 225. WebSocket Message Schema Protection

Await socketMessage(event, subject, rawJson, rules) before dispatch. Configure a byte limit, a throwing parser such as a Zod schema and a consume limiter per event. Invalid payloads within the byte limit count toward rate. Also bound WebSocket frames at transport level.

[Executable example](../../test/engine/socket-schema.spec.ts)

## 226. Outbound DNS & Address Validation

Pass an exact hostname allowlist to outboundTarget. Only default-port HTTPS URLs without credentials and with unicast answers are accepted. Pin the returned address in the transport lookup, retaining the hostname for TLS. Disable automatic redirects and validate every Location with the previous URL as base. This helper does not open a connection. See [OWASP SSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html).

[Executable example](../../test/engine/outbound-address.spec.ts)
