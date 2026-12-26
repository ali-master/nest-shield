import { positive } from "./window.js";
export interface DecisionRecord {
  id: string;
  at: number;
  service: string;
  policy: string;
  allowed: boolean;
}
export async function findDecisions(
  sources: readonly (() => Promise<readonly DecisionRecord[]>)[],
  filter: Partial<DecisionRecord>,
  limit = 100,
) {
  positive(limit, "limit");
  const rows = (await Promise.all(sources.map((read) => read()))).flat();
  return rows
    .filter((r) => Object.entries(filter).every(([k, v]) => r[k] === v))
    .sort((a, b) => b.at - a.at)
    .slice(0, limit);
}
