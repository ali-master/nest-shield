import type { RequestGate } from "./adapter.js";
import { evaluateGate } from "./adapter.js";
export function elysiaProtection(gate: RequestGate) {
  return async ({ request }: { request: Request }) => {
    const result = await evaluateGate(gate, request);
    if (!result.allow) return Response.json({ error: "Denied" }, { status: result.status });
  };
}
