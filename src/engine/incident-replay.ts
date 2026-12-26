import type { DecisionRecord } from "./decision-search.js";
export type IncidentEvent = { at: number } & (
  | { type: "health"; name: string; up: boolean }
  | { type: "policy"; revision: string }
  | { type: "decision"; record: DecisionRecord }
);
export function replayIncident(events: readonly IncidentEvent[]) {
  const health = new Map<string, boolean>();
  let revision: string | undefined;
  const frames: { revision?: string; down: string[]; decision: DecisionRecord }[] = [];
  for (const event of [...events].sort((a, b) => a.at - b.at)) {
    if (event.type === "policy") revision = event.revision;
    else if (event.type === "health") health.set(event.name, event.up);
    else
      frames.push({
        revision,
        down: [...health].filter(([, up]) => !up).map(([name]) => name),
        decision: { ...event.record },
      });
  }
  return frames;
}
