import { amount } from "./tier-price.js";
export function retrievalBudget<T extends { tokens: number; cost: number }>(
  ranked: Iterable<T>,
  docs: number,
  tokens: number,
  cost: number,
) {
  amount(docs);
  amount(tokens);
  amount(cost);
  const selected: T[] = [];
  for (const row of ranked) {
    if (selected.length >= docs || amount(row.tokens) > tokens || amount(row.cost) > cost) break;
    tokens -= row.tokens;
    cost -= row.cost;
    selected.push(row);
  }
  return selected;
}
