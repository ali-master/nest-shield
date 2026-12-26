import type { RequestGate } from "./adapter.js";
import { evaluateGate } from "./adapter.js";
export function edgeProtection(
  gate: RequestGate,
  handler: (request: Request) => Promise<Response>,
) {
  return async (request: Request) => {
    const d = await evaluateGate(gate, request);
    return d.allow ? handler(request) : Response.json({ error: "Denied" }, { status: d.status });
  };
}
export function edgeWindow(
  limit: number,
  windowMs: number,
  key: (r: Parameters<RequestGate>[0]) => string,
  maxKeys = 1000,
): RequestGate {
  if (![limit, windowMs, maxKeys].every((n) => Number.isSafeInteger(n) && n > 0))
    throw new Error("Invalid edge limits");
  const rows = new Map<string, { count: number; until: number }>();
  return async (r) => {
    const id = key(r),
      now = Date.now();
    if (!id || id.length > 1024) return { allow: false, status: 403 };
    let row = rows.get(id);
    if (!row || row.until <= now) {
      if (rows.size >= maxKeys) for (const [k, v] of rows) if (v.until <= now) rows.delete(k);
      if (rows.size >= maxKeys) return { allow: false, status: 503 };
      row = { count: 0, until: now + windowMs };
      rows.set(id, row);
    }
    if (row.count >= limit) return { allow: false, status: 429 };
    row.count++;
    return { allow: true };
  };
}
