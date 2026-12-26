import type { DependencyHealth } from "./health.js";
import { positive, identity } from "./window.js";
export function likelyCauses(
  health: DependencyHealth,
  service: string,
  incidentAt: number,
  signals: Iterable<{ service: string; at: number }>,
  lookbackMs = 60000,
) {
  positive(lookbackMs, "lookbackMs");
  if (!Number.isSafeInteger(incidentAt)) throw new RangeError("Invalid incident time");
  const rows = health.snapshot();
  const affected = rows.find((row) => row.name === identity(service));
  if (!affected) throw new RangeError("Unknown service");
  const upstream = new Set(affected.affectedBy);
  const candidates = new Map(
    rows
      .filter((r) => upstream.has(r.name) || (r.name === service && r.status === "down"))
      .map((r) => [
        r.name,
        {
          service: r.name,
          failureRate: r.failures / r.samples,
          signals: 0,
          firstAt: null as number | null,
        },
      ]),
  );
  for (const event of signals) {
    if (!Number.isSafeInteger(event.at)) throw new RangeError("Invalid signal time");
    const candidate = candidates.get(event.service);
    if (candidate && event.at <= incidentAt && incidentAt - event.at <= lookbackMs) {
      candidate.signals++;
      candidate.firstAt = Math.min(candidate.firstAt ?? event.at, event.at);
    }
  }
  return Array.from(candidates.values()).sort(
    (a, b) =>
      b.signals - a.signals ||
      b.failureRate - a.failureRate ||
      (a.firstAt ?? Infinity) - (b.firstAt ?? Infinity) ||
      a.service.localeCompare(b.service),
  );
}
