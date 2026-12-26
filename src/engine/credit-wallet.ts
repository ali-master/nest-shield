import { positive, BudgetExceeded } from "./window.js";
export class CreditWallet {
  private lots: { remaining: number; until: number }[] = [];
  constructor(private now = Date.now) {}
  topUp(units: number, until: number) {
    if (positive(until, "expiry") <= this.now()) throw new Error("Expired credit");
    this.lots.push({ remaining: positive(units, "units"), until });
    this.lots.sort((a, b) => a.until - b.until);
  }
  balance() {
    this.lots = this.lots.filter((l) => l.until > this.now() && l.remaining);
    return this.lots.reduce((sum, l) => positive(sum + l.remaining, "balance"), 0);
  }
  reserve(units: number) {
    if (this.balance() < positive(units, "units")) throw new BudgetExceeded("credit");
    const held: { remaining: number; until: number }[] = [];
    for (const lot of this.lots) {
      const n = Math.min(units, lot.remaining);
      held.push({ remaining: n, until: lot.until });
      lot.remaining -= n;
      units -= n;
      if (!units) break;
    }
    let done = false;
    return (commit: boolean) => {
      if (done) throw new Error("Already settled");
      done = true;
      if (!commit) for (const l of held) if (l.until > this.now()) this.topUp(l.remaining, l.until);
    };
  }
  draw(units: number) {
    this.reserve(units)(true);
  }
}
