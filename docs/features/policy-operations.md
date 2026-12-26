# Enterprise policy management

High priority.

## Persistent Policy Repository

Use `new PolicyRepository(state, "orders")` with a dedicated Redis namespace, persistence and no eviction. Call `save(1, document, authenticatedAuthor)` to insert a validated immutable revision and `read(1)` to retrieve it. Version numbers are positive and caller assigned. Conflicts never replace an existing revision. Back up Redis and retain all referenced revisions.

## Policy Distribution

Call `channel.publish(version, expectedGeneration)` on a trusted control node. Generation starts at zero and increases even on rollback. Poll `channel.sync(rev => install(rev.policy))` on each worker at startup and periodically. Install synchronously. A failed install is retried next poll. Polling converges to the latest revision and can skip intermediate deployments.
