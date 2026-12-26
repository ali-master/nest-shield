# Operational insights

Measure reliability, inspect decisions, investigate correlated failures and estimate future capacity and avoided costs.

## SLO and error budgets

For optional traffic call `const adjusted = applyErrorBudget(baseRule, 0.99, requests, errors, 10)` before evaluating quotas. Supply integer counts from the same external SLO window and the original QuotaRule each time. The objective must be strictly between zero and one. Errors should exclude expected admission rejections to avoid a feedback loop.

The remaining fraction falls from 1 to 0 as failures reach requests × (1 − objective). The returned rule scales the original limit linearly down to the positive floor (default 1), rounding down. An empty window uses full capacity. Recompute from fresh samples to recover. Existing charges stay in the ledger.

## Traffic heatmap

Render `trafficHeatmap([{ route: "Orders.list", at: 1000 }], 2000, 1000, 2)` in a trusted operations view. It returns an HTML table with escaped labels, numeric counts and shared blue shading relative to the busiest cell. Column headers show bucket start timestamps in milliseconds. Use handler names or route templates instead of raw URLs.

Pass an iterable over the desired window. Times run from end − widthMs × columns inclusive to end exclusive. Defaults are 12 one-minute buckets. At most 500 distinct routes and 256 columns are accepted. Counts stay readable if inline styles are disabled.

## Live request inspector

Enable `global: {enabled: true, audit: {}}` and inject ShieldAuditService. Subscribe with `const sub = audit.liveDecisions.subscribe(event => view.update(event))` and call `sub.unsubscribe()` when the viewer leaves. Nest shutdown completes the stream. Use snapshot() for earlier entries.

Each immutable event includes a millisecond timestamp, controller and method name, outcome, reason and optional rejection status. The feed covers local guard decisions before controller execution. No query, token, body or error text is included. Keep observers fast, handle observer errors and restrict any network bridge to authorized operators.

## Alert correlation

Create `const alerts = new AlertCorrelation(60000, 1000)` per process. Call `const report = alerts.record("payments", "critical", "timeout")` before dispatch. Send when report.notify is true. The report includes the fixed window start, total occurrences and a detached count per alert code.

Service and severity define a group. A new code or severity still notifies, while repeats within that group's window increment counts silently. Use stable codes without identifiers. At the configured maximum distinct active alerts (default 1,000), new codes throw BudgetExceeded. Fall back to your normal delivery path on overflow.

## Root cause analysis

Run `likelyCauses(health, "api", incidentAt, [{service: "db", at: incidentAt - 300}], 60000)` with a DependencyHealth instance sampled at incident time and timestamped failure events. Times are milliseconds. The optional lookback defaults to one minute and includes both boundaries.

Only down services on the dependency path, including the target, qualify. Rankings use matching event count, sampled failure fraction, earliest event and service name. The result includes supporting counts and times. Empty results mean no qualifying health evidence. Check traces before acting since correlation cannot prove causality.

## Capacity forecasting

Call `forecastCapacity([{at: 0, used: 40}, {at: 1000, used: 42}], 100)` with two or more increasing millisecond timestamps. Choose consistent units such as occupied connections or bytes. The function fits a least-squares slope over the supplied window and projects from the latest observed usage.

Read growthPerSecond, signed headroom, timeToFullMs and fullAt. Flat or falling usage below capacity yields null times. Already saturated systems return zero remaining time. Select a representative window and recheck after scaling events. This linear estimate does not model seasonality.

## Cost analytics

Use `estimateCosts([{allowed: 200, rejected: 50, cpuMs: 8, bytes: 4096, costPerRequest: 0.002}])` for one measurement interval. Supply a row per workload with admission counts and measured mean downstream CPU milliseconds, bytes and marginal cost per request. Keep currency consistent across rows.

The result sums used and avoided requests, cpuMs, bytes and cost separately. Count only actual denials, exclude shadow decisions, retries already charged elsewhere and guard overhead. Estimates assume rejected traffic would consume the same resources as admitted traffic and cannot serve as billing records.
