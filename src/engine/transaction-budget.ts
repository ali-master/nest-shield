import { positive, BudgetExceeded } from "./window.js";
export class TransactionBudget {
  private readonly until: number;
  private used = 0;
  private units = 0;
  constructor(
    ms: number,
    private readonly operations: number,
    private readonly maxUnits: number,
    private readonly now = () => performance.now(),
  ) {
    positive(operations, "operations");
    positive(maxUnits, "maxUnits");
    this.until = now() + positive(ms, "ms");
  }
  check() {
    if (this.now() >= this.until) throw new BudgetExceeded("transaction time");
  }
  async run<T>(units: number, work: () => Promise<T>) {
    this.check();
    if (this.used >= this.operations || this.units + positive(units, "units") > this.maxUnits)
      throw new BudgetExceeded("transaction budget");
    this.used++;
    this.units += units;
    const result = await work();
    this.check();
    return result;
  }
}
