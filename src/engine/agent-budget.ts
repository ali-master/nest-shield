import { positive, identity, BudgetExceeded } from "./window.js";
export class SharedAgentBudget {
  private spent = 0;
  constructor(
    private limit: number,
    private parent?: SharedAgentBudget,
  ) {
    positive(limit, "limit");
  }
  child(name: string, limit = this.limit) {
    identity(name);
    return new SharedAgentBudget(limit, this);
  }
  charge(units: number) {
    if (positive(units, "units") > this.limit - this.spent)
      throw new BudgetExceeded("agent budget");
    this.parent?.charge(units);
    this.spent += units;
    return this.limit - this.spent;
  }
  remaining(): number {
    return Math.min(this.limit - this.spent, this.parent?.remaining() ?? this.limit);
  }
}
