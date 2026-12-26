# Enterprise policy management

High priority.

## Persistent Policy Repository

Use `new PolicyRepository(state, "orders")` with a dedicated Redis namespace, persistence and no eviction. Call `save(1, document, authenticatedAuthor)` to insert a validated immutable revision and `read(1)` to retrieve it. Version numbers are positive and caller assigned. Conflicts never replace an existing revision. Back up Redis and retain all referenced revisions.
