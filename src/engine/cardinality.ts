import { positive, identity } from "./window.js";
export class LabelBudget {
  private readonly seen = new Set<string>();
  constructor(readonly max: number) {
    positive(max, "max");
  }
  labels(values: Record<string, string>): Record<string, string> {
    const keys = Object.keys(values).sort();
    const key = JSON.stringify(keys.map((k) => [identity(k), identity(values[k])]));
    if (!this.seen.has(key) && this.seen.size >= this.max)
      return Object.fromEntries(keys.map((k) => [k, "__overflow__"]));
    this.seen.add(key);
    return { ...values };
  }
}
