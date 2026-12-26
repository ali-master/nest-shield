import { replayIncident } from "./incident-replay.js";
import type { IncidentEvent } from "./incident-replay.js";
export function incidentReport(events: readonly IncidentEvent[]) {
  const timeline = [...events].sort((a, b) => a.at - b.at);
  const frames = replayIncident(timeline),
    denied = frames.filter((f) => !f.decision.allowed);
  return {
    timeline,
    requests: frames.length,
    denied: denied.length,
    affectedServices: [...new Set(denied.map((f) => f.decision.service))],
    relatedDependencies: [...new Set(denied.flatMap((f) => f.down))],
    revisions: [...new Set(denied.map((f) => f.revision).filter(Boolean))],
  };
}
