import type { RequestGate, GateInput } from "./adapter.js";
import { evaluateGate } from "./adapter.js";

export function expressProtection(gate: RequestGate) {
  return (
    request: GateInput,
    response: { status(code: number): { json(body: unknown): unknown } },
    next: (error?: unknown) => void,
  ) => {
    void evaluateGate(gate, request).then((d) => {
      if (d.allow) next();
      else response.status(d.status).json({ error: "Denied" });
    }, next);
  };
}
