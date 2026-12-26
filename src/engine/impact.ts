import { amount } from "./tier-price.js";
export function policyImpact(
  rows: Iterable<{ user: string; before: boolean; after: boolean; value: number }>,
) {
  let denials = 0,
    revenue = 0;
  const users = new Set<string>();
  for (const r of rows) {
    if (r.before === r.after) continue;
    users.add(r.user);
    denials += r.after ? -1 : 1;
    revenue += amount(r.value) * (r.after ? 1 : -1);
    if (!Number.isSafeInteger(revenue)) throw new Error("Revenue overflow");
  }
  return { users: users.size, denials, revenue };
}
