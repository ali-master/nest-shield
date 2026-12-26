import { amount, priceBands } from "./tier-price.js";
import type { PriceBand } from "./tier-price.js";
export function volumePrice(units: number, tiers: readonly PriceBand[]) {
  const selected = priceBands(units, tiers)
    .filter((b) => b.count)
    .at(-1);
  return amount(units * (selected?.price ?? 0));
}
