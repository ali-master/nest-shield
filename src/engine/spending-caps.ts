import type { AtomicState } from "./reservation.js";
import { positive, identity, BudgetExceeded } from "./window.js";
export function spendWithin(
  state: AtomicState,
  org: string,
  account: string,
  cost: number,
  caps: { daily: number; monthly: number; organization: number },
) {
  const owner = JSON.stringify([identity(org), identity(account)]);
  return state.update("spending", [`day${owner}`, `month${owner}`, `org${org}`], (rows, now) => {
    const date = new Date(now),
      y = date.getUTCFullYear(),
      m = date.getUTCMonth();
    const month = Date.UTC(y, m + 1, 1),
      day = Date.UTC(y, m, date.getUTCDate() + 1);
    const writes = [caps.daily, caps.monthly, caps.organization].map((cap, i) => {
      const value = Number(rows[i] ?? 0) + positive(cost, "cost");
      if (value > positive(cap, "cap")) throw new BudgetExceeded("spend");
      return { value, until: i ? month : day };
    });
    return { writes, result: writes.map((w) => w.value) };
  });
}
