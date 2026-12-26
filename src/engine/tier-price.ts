export interface PriceBand {
  through: number;
  price: number;
}
export function amount(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError("Invalid amount");
  return n;
}
export function priceBands(units: number, tiers: readonly PriceBand[]) {
  amount(units);
  let prev = 0;
  const bands = tiers.map(({ through, price }) => {
    if (amount(through) <= prev) throw new Error("Unordered tiers");
    const count = Math.max(0, Math.min(units, through) - prev);
    prev = through;
    return { count, price: amount(price) };
  });
  if (!bands.length || units > prev) throw new RangeError("Unpriced units");
  return bands;
}
export function tierPrice(units: number, tiers: readonly PriceBand[]) {
  return amount(priceBands(units, tiers).reduce((sum, b) => sum + b.count * b.price, 0));
}
