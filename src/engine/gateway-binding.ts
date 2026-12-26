import { resourceName } from "./istio-policy.js";
export function gatewayBinding(
  namespace: string,
  kind: "Gateway" | "HTTPRoute",
  name: string,
  policy: string,
) {
  if (!["Gateway", "HTTPRoute"].includes(kind)) throw new Error("Invalid gateway kind");
  return {
    apiVersion: "shield.usestrict.dev/v1alpha1",
    kind: "ShieldPolicy",
    metadata: { namespace: resourceName(namespace), name: resourceName(policy) },
    spec: { targetRef: { group: "gateway.networking.k8s.io", kind, name: resourceName(name) } },
  };
}
export function resolveGatewayPolicy(
  binding: ReturnType<typeof gatewayBinding>,
  target: { apiVersion: string; kind: string; metadata: { namespace: string; name: string } },
) {
  const ref = binding.spec.targetRef;
  if (
    target.apiVersion.split("/")[0] !== ref.group ||
    ref.kind !== target.kind ||
    ref.name !== target.metadata.name ||
    binding.metadata.namespace !== target.metadata.namespace
  )
    throw new Error("Gateway target mismatch");
  return binding.metadata.name;
}
