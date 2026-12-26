import { identity } from "./window.js";
export interface ServiceSpan {
  trace: string;
  id: string;
  parent?: string;
  service: string;
  start: number;
  end: number;
}
export function requestPath(trace: string, spans: readonly ServiceSpan[]) {
  identity(trace);
  const index = new Map<string, ServiceSpan>();
  for (const span of spans) {
    if (span.trace !== trace) continue;
    identity(span.service);
    if (
      index.has(identity(span.id)) ||
      !Number.isFinite(span.start) ||
      !Number.isFinite(span.end) ||
      span.end < span.start
    )
      throw new RangeError("Invalid span");
    index.set(span.id, span);
  }
  return [...index.values()]
    .sort((a, b) => a.start - b.start)
    .map((s) => ({
      ...s,
      duration: s.end - s.start,
      caller: s.parent ? index.get(s.parent)?.service : undefined,
    }));
}
