# 3.12.0 · Governance & Compliance

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## 279. Resource-Scoped RBAC

Call canManage(grants, trustedRoles, action, resource) at the management boundary. Every grant contains a role, allowed actions and an exact organization, environment, service and policy. Missing grants deny access. Obtain roles from the authenticated session.

[Executable example](../../test/engine/scoped-grants.spec.ts)

## 280. Separation of Duties

After ReviewedDeployment.approve, publish through publishReviewed(channel, version, generation, publisher). The author, recorded reviewer and authenticated publisher must be distinct. Restrict direct channel.publish access so users cannot skip review. Generation checks still apply.

[Executable example](../../test/engine/separate-duties.spec.ts)

## 281. Time-Limited Access

Use temporaryAccess with scoped grants carrying absolute from and until timestamps in milliseconds. Check each privileged operation with a trusted clock. Start is inclusive, end exclusive. Reload grants after revocation and avoid caching positive decisions.

[Executable example](../../test/engine/temporary-grants.spec.ts)
