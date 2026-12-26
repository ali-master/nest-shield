import type { DecisionRecord } from "./decision-search.js";
export function reviewDenials(records: DecisionRecord[], legitimate: ReadonlyMap<string, boolean>) {
  const totals = new Map<string, { blocked: number; reviewed: number; falsePositives: number }>();
  for (const r of records) {
    if (r.allowed) continue;
    const row = totals.get(r.policy) ?? { blocked: 0, reviewed: 0, falsePositives: 0 };
    row.blocked++;
    if (legitimate.has(r.id)) row.reviewed++;
    if (legitimate.get(r.id)) row.falsePositives++;
    totals.set(r.policy, row);
  }
  return totals;
}
