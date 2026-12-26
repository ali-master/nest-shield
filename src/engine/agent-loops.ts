import { identity, positive, BudgetExceeded } from "./window.js";
export class AgentLoopGuard {
  private history: string[] = [];
  private stopped = false;
  constructor(
    private readonly maxCalls: number,
    private readonly repeats = 3,
  ) {
    positive(maxCalls, "maxCalls");
    if (positive(repeats, "repeats") < 2) throw new RangeError("Invalid repeat threshold");
  }
  check(tool: string, argumentKey: string) {
    if (this.stopped || this.history.length >= this.maxCalls)
      throw new BudgetExceeded("agent calls");
    const h = this.history;
    h.push(JSON.stringify([identity(tool), identity(argumentKey)]));
    for (let size = 1; size * this.repeats <= h.length; size++) {
      let matched = true;
      for (let i = h.length - 1; i >= h.length - size * (this.repeats - 1); i--) {
        if (h[i] !== h[i - size]) {
          matched = false;
          break;
        }
      }
      if (matched) {
        this.stopped = true;
        throw new BudgetExceeded("agent loop");
      }
    }
  }
}
