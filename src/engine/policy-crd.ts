import { validatePolicy } from "./policies.js";
import { identity } from "./window.js";
export function shieldResource(name: string, policy: unknown) {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(identity(name)))
    throw new RangeError("Invalid resource name");
  return {
    apiVersion: "shield.usex.dev/v1alpha1",
    kind: "ShieldPolicy",
    metadata: { name },
    spec: validatePolicy(policy),
  };
}
