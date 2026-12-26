import { compileProtection } from "./compiled-policy.js";
import { positive } from "./window.js";
export class LastGoodPolicy {
  private active?: ReturnType<typeof compileProtection>;
  private at = 0;
  constructor(
    private maxAgeMs: number,
    private now = Date.now,
  ) {
    positive(maxAgeMs, "maxAgeMs");
  }
  async refresh(load: () => Promise<unknown>) {
    try {
      this.active = compileProtection(await load());
      this.at = this.now();
      return { fresh: true };
    } catch (error) {
      this.resolve();
      return { fresh: false, error };
    }
  }
  resolve() {
    if (!this.active || this.now() - this.at >= this.maxAgeMs) throw new Error("No usable policy");
    return this.active.resolve();
  }
}
