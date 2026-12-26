import { z } from "zod";
import type { PolicyDocument } from "./policies.js";
import { policyFixture } from "./fixtures.js";
const token = z.int().nonnegative().optional();
const trace = z
  .array(
    z.strictObject({
      at: z.int().nonnegative().max(8640000000000000),
      units: z.int().positive().default(1),
      subject: z.strictObject({
        user: token,
        ip: token,
        apiKey: token,
        tenant: token,
        organization: token,
        team: token,
        operation: token,
      }),
    }),
  )
  .max(100000);
export function replayTraffic(current: PolicyDocument, candidate: PolicyDocument, input: unknown) {
  const parsed = trace.safeParse(input);
  if (!parsed.success) throw new TypeError("Expected anonymous traffic trace");
  const before = policyFixture(current);
  const after = policyFixture(candidate);
  return parsed.data.map(({ at, units, subject }) => {
    const delta = at - before.now();
    before.advance(delta);
    after.advance(delta);
    const ids = Object.fromEntries(
      Object.entries(subject)
        .filter(([, n]) => n !== undefined)
        .map(([k, n]) => [k, String(n)]),
    );
    const allowed = before.request(ids, units);
    const proposed = after.request(ids, units);
    return { at, current: allowed, candidate: proposed, changed: allowed !== proposed };
  });
}
