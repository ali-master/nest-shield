import { identity } from "./window.js";
import { amount } from "./tier-price.js";
export interface UsageLine {
  at: number;
  operation: string;
  units: number;
  cost: number;
}
export function usageStatement(lines: Iterable<UsageLine>, from: number, to: number) {
  if (amount(from) >= amount(to)) throw new Error("Invalid period");
  const result = new Map<string, { units: number; cost: number }>();
  for (const l of lines) {
    if (amount(l.at) < from || l.at >= to) continue;
    const key = identity(l.operation),
      row = result.get(key) ?? { units: 0, cost: 0 };
    result.set(key, {
      units: amount(row.units + amount(l.units)),
      cost: amount(row.cost + amount(l.cost)),
    });
  }
  return result;
}
