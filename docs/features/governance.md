# 3.12.0 · Governance & Compliance

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 279. Resource-Scoped RBAC

Call canManage(grants, trustedRoles, action, resource) at the management boundary. Every grant contains a role, allowed actions and an exact organization, environment, service and policy. Missing grants deny access. Obtain roles from the authenticated session.

[Executable example](../../test/engine/scoped-grants.spec.ts)
