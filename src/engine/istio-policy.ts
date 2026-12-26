import { identity } from "./window.js";
export function resourceName(value: string) {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(identity(value)))
    throw new Error("Invalid resource name");
  return value;
}
export function istioPolicy(namespace: string, app: string, provider: string, paths: string[]) {
  if (!paths.length || paths.some((p) => !p.startsWith("/"))) throw new Error("Expected paths");
  return {
    apiVersion: "security.istio.io/v1",
    kind: "AuthorizationPolicy",
    metadata: { namespace: resourceName(namespace), name: resourceName(`shield-${app}`) },
    spec: {
      selector: { matchLabels: { app: resourceName(app) } },
      action: "CUSTOM",
      provider: { name: identity(provider) },
      rules: [{ to: [{ operation: { paths } }] }],
    },
  };
}
