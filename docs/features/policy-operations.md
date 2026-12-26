# Enterprise policy management

High priority.

## Persistent Policy Repository

Use `new PolicyRepository(state, "orders")` with a dedicated Redis namespace, persistence and no eviction. Call `save(1, document, authenticatedAuthor)` to insert a validated immutable revision and `read(1)` to retrieve it. Version numbers are positive and caller assigned. Conflicts never replace an existing revision. Back up Redis and retain all referenced revisions.

## Policy Distribution

Call `channel.publish(version, expectedGeneration)` on a trusted control node. Generation starts at zero and increases even on rollback. Poll `channel.sync(rev => install(rev.policy))` on each worker at startup and periodically. Install synchronously. A failed install is retried next poll. Polling converges to the latest revision and can skip intermediate deployments.

## Policy Diff

Use `diffPolicy(before, after)` on two documents. Both are validated first. Each result includes the ID, kind, and the previous and next rule when present. Results are ordered by ID and ignore rule reordering. A rename appears as removal and addition.

## Approval Workflow

Expose only `new ReviewedDeployment(channel)` to a constrained deployment workflow. Call `approve(version, reviewer)` with a canonical authenticated identity distinct from the author. A single immutable approval attaches to that revision. Then `publish(version, expectedGeneration)` checks approval. Keep direct access to Redis and PolicyChannel private.

## Policy RBAC

Build `new PolicyAccess(channel, roleGrants)` with a server-owned Map. Resolve each request with `access.as(principal.id, principal.roles)` from the identity provider. A missing grant throws synchronously. Edit and approval bind the actor automatically. Publishing still requires independent review. Never accept role grants or an actor from the request body.

## Scheduled Policy Deployment

An authorized scheduler calls `schedule(version, unixMs)` to replace the pending job per service. Poll `tick()` from a durable worker. Redis time controls when publication becomes eligible. Approval is mandatory. An intervening deployment invalidates the job and concurrent publishers can receive a stale-generation error.

## Automatic Policy Rollback

From a trusted health monitor call `rollbackUnhealthy(channel, generation, window, 0.05, 100)` for a new rollout. Use errors and requests for that generation only. At or above five percent errors after at least 100 requests, it reactivates the previous deployed version without seeking a second approval. Do not monitor the rollback as a fresh rollout.

## Configuration Drift Detection

Compare the desired revision against worker-reported active state with `policyDrift(target, {east, west, canary:null})`. Pass null explicitly for a silent worker. Each deviation reports the worker and reason. A matching version with different effective rules still flags content drift. Reports omit raw documents.
