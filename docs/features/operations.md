# Operational insights

Measure reliability, inspect decisions, investigate correlated failures and estimate future capacity and avoided costs.

## SLO and error budgets

For optional traffic call `const adjusted = applyErrorBudget(baseRule, 0.99, requests, errors, 10)` before evaluating quotas. Supply integer counts from the same external SLO window and the original QuotaRule each time. The objective must be strictly between zero and one. Errors should exclude expected admission rejections to avoid a feedback loop.

The remaining fraction falls from 1 to 0 as failures reach requests × (1 − objective). The returned rule scales the original limit linearly down to the positive floor (default 1), rounding down. An empty window uses full capacity. Recompute from fresh samples to recover. Existing charges stay in the ledger.
