# Revision ownership and rollout

## Single-process policy book

The initial `PolicyBook` revision is 1. Capture the expected version when reading. Publish with that value and re-read on conflict. Review history before restoring a prior revision. Rollback itself creates a revision. Preserve a deterministic canary cohort with one trusted dimension and stable salt. Test temporary override expiry, the canary selection and the normal path independently. A remote fetch with `refreshPolicy` still requires a trusted source and validation.

Use `PolicyRuntime` with a local ledger for decisions and diagnostics. In Nest wire the correct `PolicyGuard` or `QuotaGuard` explicitly. A `QuotaPolicy` annotation alone cannot resolve a subject or choose the backing ledger.

## Coordinated policy deployment in 3.0.0

Associate a `PolicyRepository` with a unique service and environment, then place a `PolicyChannel` over it. Save the revision before switching the pointer. The expected pointer generation is distinct from the policy version. Each process must call sync and install the document. Check `policyDrift` and do not treat successful publication as a rollout acknowledgement.

Map authenticated roles to grants with `PolicyAccess`. `ReviewedDeployment` excludes the author as reviewer. Do not assume it also enforces a third publisher. Use `DeploymentSchedule` for an intended activation time and `rollbackUnhealthy` with measured criteria. Use `EnvironmentPipeline` for ordered environments. Protect `ShieldControlModule` with verified sessions. Record the actor and outcome in an authorized audit sink.

## Development capabilities

Use these paths only when the installed package exposes them.

- **3.1.0** introduces `UnifiedRuntime` for local and distributed ledgers. Validate dynamic data with `AsyncPolicies` or freeze static documents with `compileProtection`. Order dependent stages with `orderStages` before `protectWork`. Reject cycles at bootstrap. An ordinary chain cannot roll back independent side effects. Establish `decisionScope` at the request boundary.
- **3.3.0** uses bounded `LastGoodPolicy` freshness, `watchPolicy` notifications plus periodic reconciliation and `RolloutAcks` after installation. Advance `progressiveRollout` only after sampling health. Apply a safe fallback when `PolicySwitch.status` returns a suspension. Archive reason and expiry.
- **3.12.0** adds exact scoped grants, expiring access and `publishReviewed` for three distinct identities. Restrict raw publish operations too. `archiveAudit` requires a backend configured for retention. `retainRecords` plans changes the application must persist. Keep missing evidence distinct from passing controls in `controlEvidence`.
- **4.0.0** adds a Web Request management handler. Authorize every resource, check its schema and keep version comparison and persistence in the supplied backend.
