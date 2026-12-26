# 3.10.0 · Cloud & Service Mesh

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 267. Envoy External Rate Limit Service

Register envoyRateService(decide) on a gRPC server using the [Envoy v3 RateLimitService definition](https://www.envoyproxy.io/docs/envoy/latest/api-v3/service/ratelimit/v3/rls.proto) with camel-case fields. Decide receives domain, all descriptors and hit count. Return true to allow. Errors go to the gRPC callback. Configure failure handling on the proxy.

[Executable example](../../test/engine/envoy-rate.spec.ts)

## 268. Envoy External Authorization

Register envoyAuthorization(allow) as the implementation of the [v3 Authorization service](https://www.envoyproxy.io/docs/envoy/latest/api-v3/service/auth/v3/external_auth.proto). The callback receives the HTTP attributes. Missing HTTP data denies the request. Explicit denial returns permission denied and HTTP 403. Authenticate the proxy connection separately.

[Executable example](../../test/engine/envoy-auth.spec.ts)

## 269. Istio Integration

Serialize istioPolicy(namespace, app, provider, paths) to JSON or YAML and apply it in the target namespace. First configure an [Istio extension provider](https://istio.io/latest/docs/tasks/security/authorization/authz-custom/) pointing to your authorization server. The selector targets the app label. Verify matching paths in staging.

[Executable example](../../test/engine/istio-policy.spec.ts)

## 270. Kubernetes Gateway API Integration

Use gatewayBinding(namespace, kind, name, policy) for a same-namespace [Gateway API policy attachment](https://gateway-api.sigs.k8s.io/reference/policy-attachment/). Install the supplied CRD, then call resolveGatewayPolicy(binding, target) from your reconciler to look up the named policy before configuring the proxy. The CRD alone does not enforce traffic rules.

[Executable example](../../test/engine/gateway-binding.spec.ts)
