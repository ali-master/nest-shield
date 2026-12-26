# 3.4.0 · Advanced API Security

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 219. Trusted Proxy Resolution

Pass the socket peer, raw X-Forwarded-For and explicit proxy CIDRs to clientAddress. It walks right to left until the first untrusted peer and collapses mapped IPv4 addresses. Reject malformed trusted hops. Configure ingress to replace incoming forwarding headers. See [Express proxy guidance](https://expressjs.com/en/guide/behind-proxies.html).

[Executable example](../../test/engine/trusted-proxy.spec.ts)

## 220. IP Subnet Rate Limiting

Use `limiter.consume(subnetKey(clientAddress(...)))` for aggregate controls. Prefix lengths default to IPv4 /24 and IPv6 /64. Configure both explicitly when many unrelated clients share a network. Mapped addresses follow IPv4 rules.

[Executable example](../../test/engine/subnet.spec.ts)
