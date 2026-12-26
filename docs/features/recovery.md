# Advanced resilience

Critical priority.

## Deadline Propagation

Wrap each handler with `withRequestDeadline(2000, incoming, async signal => fetch(url, {signal, headers: deadlineHeaders()}))`. The x-shield-deadline header carries absolute Unix milliseconds. The earliest local, inherited or received deadline wins. Strip untrusted external values and keep clocks synchronized. Invalid or elapsed deadlines reject before work starts. Ignore malformed requests at your HTTP boundary.

## Adaptive Concurrency

Share `new AdaptiveConcurrency(200, 32, 2)` per dependency. Each run(work) measures elapsed milliseconds, starting at two slots. A successful call within 200 ms adds one slot up to 32. Slower or failed calls reduce capacity by 30 percent down to the minimum. Existing work drains naturally. Saturation rejects immediately. Use observe(ms) only for external samples that have not already passed through run.
