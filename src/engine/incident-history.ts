import { identity } from "./window.js";
export interface IncidentEntry {
  service: string;
  at: number;
  kind: "failure" | "policy" | "recovery";
  detail: string;
}
export function incidentHistory(
  services: readonly string[],
  from: number,
  to: number,
  events: readonly IncidentEntry[],
) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from > to)
    throw new RangeError("Invalid interval");
  const names = new Set(services.map(identity));
  return events
    .filter((e) => names.has(e.service) && e.at >= from && e.at <= to)
    .sort((a, b) => a.at - b.at)
    .map((e) => ({ ...e, elapsedMs: e.at - from }));
}
