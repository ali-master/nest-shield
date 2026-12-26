import { positive, BudgetExceeded } from "./window.js";
export class ReservedSlots {
  private active = 0;
  private standard = 0;
  constructor(
    private total: number,
    private reserved: number,
  ) {
    if (positive(reserved, "reserved") > positive(total, "total"))
      throw new RangeError("Invalid reservation");
  }
  async run<T>(premium: boolean, work: () => Promise<T>) {
    if (this.active >= this.total || (!premium && this.standard >= this.total - this.reserved))
      throw new BudgetExceeded("slots");
    this.active++;
    if (!premium) this.standard++;
    try {
      return await work();
    } finally {
      this.active--;
      if (!premium) this.standard--;
    }
  }
}
