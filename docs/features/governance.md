# 3.12.0 · Governance & Compliance

Import the public APIs below from `@usex/nest-shield` unless a section specifies another entry point. Each example has an executable counterpart in the linked test.

## Check a temporary grant

```js
import { temporaryAccess, controlEvidence } from "@usex/nest-shield"

const scope = { organization: "acme", service: "orders", environment: "staging", policy: "read" }
const grants = [{ role: "ops", scope, actions: ["edit"], from: 100, until: 200 }]
const allowed = temporaryAccess(grants, ["ops"], "edit", scope, 200)
const evidence = controlEvidence(["expiry"], [
  { control: "expiry", at: 200, artifact: "check-01", passed: !allowed }
], 100, 300)
if (JSON.parse(evidence).controls[0].status !== "pass") throw new Error("Expiry failed")
```

## 279. Resource-Scoped RBAC

Call canManage(grants, trustedRoles, action, resource) at the management boundary. Every grant contains a role, allowed actions and an exact organization, environment, service and policy. Missing grants deny access. Obtain roles from the authenticated session.

[Executable example](../../test/engine/scoped-grants.spec.ts)

## 280. Separation of Duties

After ReviewedDeployment.approve, publish through publishReviewed(channel, version, generation, publisher). The author, recorded reviewer and authenticated publisher must be distinct. Restrict direct channel.publish access so users cannot skip review. Generation checks still apply.

[Executable example](../../test/engine/separate-duties.spec.ts)

## 281. Time-Limited Access

Use temporaryAccess with scoped grants carrying absolute from and until timestamps in milliseconds. Check each privileged operation with a trusted clock. Start is inclusive, end exclusive. Reload grants after revocation and avoid caching positive decisions.

[Executable example](../../test/engine/temporary-grants.spec.ts)

## 282. Immutable Audit Storage

Call archiveAudit with an S3-compatible Object Lock writer, bucket, redacted event and future retain-until date. The request uses conditional creation and compliance retention. Storage configuration enforces immutability. Test retention settings on disposable data before production. No cloud calls are made during unit tests.

[Executable example](../../test/engine/immutable-audit.spec.ts)

## 283. Data Retention Policies

Run retainRecords on bounded batches in a retention job. Supply ages in milliseconds and an allowlist-based anonymizer. Apply replacements and deletions transactionally to the source system after checking holds. Keep the returned deletion list private. This planner does not delete database rows itself.

[Executable example](../../test/engine/retention.spec.ts)

## 284. Compliance Evidence Export

Use controlEvidence(controlIds, events, fromMs, toMs) to export JSON for an inclusive-start, exclusive-end review period. Reference artifacts by opaque IDs. A control without evidence is missing. Any failed observation fails the control. This is technical evidence for human review.

[Executable example](../../test/engine/evidence.spec.ts)
