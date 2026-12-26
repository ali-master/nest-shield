import type { PolicyGrant } from "./policy-rbac.js";
import { identity } from "./window.js";
export interface PolicyScope {
  organization: string;
  environment: string;
  service: string;
  policy: string;
}
export interface ResourceGrant {
  role: string;
  scope: PolicyScope;
  actions: readonly PolicyGrant[];
}
export function canManage(
  grants: readonly ResourceGrant[],
  roles: readonly string[],
  action: PolicyGrant,
  resource: PolicyScope,
) {
  const keys = ["organization", "environment", "service", "policy"] as const;
  for (const key of keys) identity(resource[key]);
  return grants.some(
    (g) =>
      roles.includes(identity(g.role)) &&
      g.actions.includes(action) &&
      keys.every((k) => g.scope[k] === resource[k]),
  );
}
