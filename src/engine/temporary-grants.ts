import { canManage } from "./scoped-grants.js";
import type { ResourceGrant, PolicyScope } from "./scoped-grants.js";
import type { PolicyGrant } from "./policy-rbac.js";
export function temporaryAccess(
  grants: readonly (ResourceGrant & { from: number; until: number })[],
  roles: string[],
  action: PolicyGrant,
  resource: PolicyScope,
  at = Date.now(),
) {
  return canManage(
    grants.filter(
      (g) =>
        Number.isSafeInteger(g.from) &&
        Number.isSafeInteger(g.until) &&
        g.from <= at &&
        at < g.until,
    ),
    roles,
    action,
    resource,
  );
}
