# 3.10.0 · Cloud & Service Mesh

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 267. Envoy External Rate Limit Service

Register envoyRateService(decide) on a gRPC server using the [Envoy v3 RateLimitService definition](https://www.envoyproxy.io/docs/envoy/latest/api-v3/service/ratelimit/v3/rls.proto) with camel-case fields. Decide receives domain, all descriptors and hit count. Return true to allow. Errors go to the gRPC callback. Configure failure handling on the proxy.

[Executable example](../../test/engine/envoy-rate.spec.ts)
