import { evaluateGate } from "./adapter.js";
import type { RequestGate } from "./adapter.js";

export function honoProtection(gate: RequestGate) {
  return async (context: { req: { raw: Request } }, next: () => Promise<void>) => {
    const d = await evaluateGate(gate, context.req.raw);
    if (!d.allow) return Response.json({ error: "Denied" }, { status: d.status });
    await next();
  };
}
