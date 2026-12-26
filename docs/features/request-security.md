# 3.4.0 · Advanced API Security

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 219. Trusted Proxy Resolution

Pass the socket peer, raw X-Forwarded-For and explicit proxy CIDRs to clientAddress. It walks right to left until the first untrusted peer and collapses mapped IPv4 addresses. Reject malformed trusted hops. Configure ingress to replace incoming forwarding headers. See [Express proxy guidance](https://expressjs.com/en/guide/behind-proxies.html).

[Executable example](../../test/engine/trusted-proxy.spec.ts)
