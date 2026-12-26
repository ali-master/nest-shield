# 3.10.0 · Cloud & Service Mesh

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Generate resources for review

```js
import { istioPolicy, gatewayBinding, terraformResource } from "@usex/nest-shield"

const authorization = istioPolicy("orders", "api", "shield", ["/checkout/*"])
const binding = gatewayBinding("orders", "HTTPRoute", "checkout", "checkout-limit")
const service = terraformResource("service", "orders", { environment: "staging" })
JSON.stringify({ authorization, binding, service })
```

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

## 271. Terraform Provider

Build the [Terraform SDK provider](https://developer.hashicorp.com/terraform/plugin/sdkv2/resources) in terraform-provider-shield with `go test ./... && go build .`. Install via a Terraform CLI development override. Configure provider shield with endpoint (HTTPS origin) and token (sensitive). Use terraformResource(kind, name, document) to generate a .tf.json resource. shield_policy, shield_service and shield_environment use the v1 control API. Names are unique within a kind. PUT is an upsert. Store state securely.

[Executable example](../../test/engine/terraform.spec.ts)

## 272. OpenFeature Integration

Wrap a stage in flaggedStage(client, flagName, subject, stage) using an [OpenFeature](https://openfeature.dev/specification/sections/flag-evaluation/) server client. Use a stable targeting key for gradual rollout. Only an explicit false bypasses the stage. Errors and default evaluation keep protection enabled.

[Executable example](../../test/engine/open-feature.spec.ts)
