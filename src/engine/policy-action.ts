import { z } from "zod";
import { simulatePolicies, validatePolicy } from "./policies.js";
import { QuotaLedger } from "./quotas.js";
const request = z.strictObject({
  subject: z.record(z.string(), z.string().min(1).max(1024)),
  units: z.int().positive().optional(),
});
export function compareTraffic(before: unknown, after: unknown, traffic: unknown) {
  const time = Date.now();
  const samples = z.array(request).min(1).max(500).parse(traffic);
  const current = validatePolicy(before),
    candidate = validatePolicy(after);
  if (samples.length * (current.rules.length + candidate.rules.length) > 20000)
    throw new RangeError("Simulation too large");
  const rows = simulatePolicies(
    new QuotaLedger(20000, undefined, () => time),
    current,
    candidate,
    samples,
  );
  return {
    total: rows.length,
    changed: rows.filter((r) => r.changed).length,
    newDenials: rows.filter((r) => r.current.allowed && !r.candidate.allowed).length,
    currentAllowed: rows.filter((r) => r.current.allowed).length,
    candidateAllowed: rows.filter((r) => r.candidate.allowed).length,
  };
}
