import type { RequestGate } from "./adapter.js";
import { evaluateGate } from "./adapter.js";
export function fastifyProtection(gate: RequestGate) {
  return async function shield(
    request: {
      url: string;
      method: string;
      headers: Record<string, string | string[] | undefined>;
    },
    reply: { code(n: number): { send(body: unknown): unknown } },
  ) {
    const result = await evaluateGate(gate, request);
    if (!result.allow) return reply.code(result.status).send({ error: "Denied" });
  };
}
