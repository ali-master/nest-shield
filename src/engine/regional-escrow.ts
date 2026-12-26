import { positive, BudgetExceeded, identity } from "./window.js";
import type { AtomicState } from "./reservation.js";
export async function allocateEscrow(
  state: AtomicState,
  budget: string,
  region: string,
  total: number,
  units: number,
  windowMs: number,
) {
  const start = performance.now();
  const ttl = await state.update("escrow", [identity(budget)], ([raw], now) => {
    const row = (raw as
      | { total: number; used: number; regions: string[]; until: number }
      | undefined) ?? {
      total: positive(total, "total"),
      used: 0,
      regions: [],
      until: now + positive(windowMs, "window"),
    };
    if (
      row.total !== total ||
      row.regions.includes(identity(region)) ||
      row.used + positive(units, "units") > total
    )
      throw new BudgetExceeded("escrow");
    row.used += units;
    row.regions.push(region);
    return { result: row.until - now, writes: [{ value: row, until: row.until }] };
  });
  let left = units;
  return (charge = 1) => {
    if (performance.now() >= start + ttl || positive(charge, "charge") > left)
      throw new BudgetExceeded("regional balance");
    left -= charge;
    return left;
  };
}
