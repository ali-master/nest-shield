import { BudgetExceeded } from "./window.js";

function percentage(value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 100)
    throw new RangeError("Risk must be between 0 and 100");
  return value;
}

export class RiskPolicy {
  constructor(
    private readonly challengeAt = 40,
    private readonly blockAt = 80,
  ) {
    if (percentage(challengeAt) >= percentage(blockAt))
      throw new RangeError("Invalid risk thresholds");
  }
  assess(signals: readonly { risk: number; weight: number }[]) {
    let sum = 0;
    let weights = 0;
    for (const signal of signals) {
      if (!Number.isFinite(signal.weight) || signal.weight <= 0)
        throw new RangeError("Invalid risk weight");
      sum += percentage(signal.risk) * signal.weight;
      weights += signal.weight;
    }
    const risk = percentage(sum / weights);
    const action =
      risk >= this.blockAt ? "block" : risk >= this.challengeAt ? "challenge" : "allow";
    return { risk, action } as const;
  }
  enforce(signals: readonly { risk: number; weight: number }[]) {
    const result = this.assess(signals);
    if (result.action !== "allow") throw new BudgetExceeded(result.action);
    return result;
  }
}
