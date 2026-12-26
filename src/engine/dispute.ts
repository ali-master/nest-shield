import { amount, tierPrice } from "./tier-price.js";
import type { PriceBand } from "./tier-price.js";
import { volumePrice } from "./volume-price.js";
import { identity } from "./window.js";
export function replayCharge(
  snapshot: { revision: string; mode: "volume" | "tiered"; bands: PriceBand[]; included: number },
  units: number,
  billed: number,
) {
  const billable = Math.max(0, amount(units) - amount(snapshot.included));
  const expected = (snapshot.mode === "volume" ? volumePrice : tierPrice)(billable, snapshot.bands);
  return {
    revision: identity(snapshot.revision),
    billable,
    expected,
    difference: amount(billed) - expected,
  };
}
