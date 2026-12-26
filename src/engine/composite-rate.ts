import { RateAlgorithm } from "./algorithm.js";
export class CompositeRateLimit {
  private readonly rules: RateAlgorithm[];
  constructor(...rules: RateAlgorithm[]) {
    if (!rules.length || new Set(rules).size !== rules.length)
      throw new RangeError("Expected distinct limiters");
    this.rules = rules;
  }
  consume(key: string, units = 1) {
    return RateAlgorithm.chargeAll(this.rules, key, units);
  }
}
