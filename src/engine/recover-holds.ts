import type { Balance, AtomicState } from "./reservation.js";
export function releaseExpired(row: Balance, now: number) {
  const before = row.used;
  row.holds = row.holds.filter((h) => {
    if (h.expiry > now) return true;
    row.used -= h.units;
    return false;
  });
  return before - row.used;
}
export function recoverHolds(state: AtomicState, keys: string[]) {
  return state.update("holds", keys, (values, now) => {
    let result = 0;
    const writes = values.map((value) => {
      if (!value) return null;
      const row = value as Balance;
      result += releaseExpired(row, now);
      return { value: row, until: row.until };
    });
    return { result, writes };
  });
}
