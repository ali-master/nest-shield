export interface GateInput {
  method: string;
  url: string;
  headers: Headers | Record<string, string | string[] | undefined>;
}
export type RequestGate = (
  request: GateInput,
) => Promise<{ allow: true } | { allow: false; status: 401 | 403 | 429 | 503 }>;
export async function evaluateGate(gate: RequestGate, input: GateInput) {
  const decision = await gate({ method: input.method, url: input.url, headers: input.headers });
  if (decision?.allow === true) return decision;
  if (decision?.allow === false && [401, 403, 429, 503].includes(decision.status)) return decision;
  throw new Error("Invalid gate decision");
}
