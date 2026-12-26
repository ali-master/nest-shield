# Advanced resilience

Critical priority.

## Deadline Propagation

Wrap each handler with `withRequestDeadline(2000, incoming, async signal => fetch(url, {signal, headers: deadlineHeaders()}))`. The x-shield-deadline header carries absolute Unix milliseconds. The earliest local, inherited or received deadline wins. Strip untrusted external values and keep clocks synchronized. Invalid or elapsed deadlines reject before work starts. Ignore malformed requests at your HTTP boundary.
