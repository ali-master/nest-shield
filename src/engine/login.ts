import { BudgetExceeded, identity, positive } from "./window.js";
import { ExpiringMap } from "./expiry.js";

export class LoginProtection {
  private readonly failures: ExpiringMap<{ count: number; until: number }>;
  constructor(
    private readonly accountLimit = 5,
    private readonly sourceLimit = 20,
    private readonly windowMs = 900000,
    capacity = 10000,
  ) {
    positive(accountLimit, "accountLimit");
    positive(sourceLimit, "sourceLimit");
    positive(windowMs, "windowMs");
    this.failures = new ExpiringMap(capacity);
  }
  private keys(account: string, source: string) {
    return [`account:${identity(account)}`, `source:${identity(source)}`];
  }
  check(account: string, source: string) {
    const keys = this.keys(account, source);
    const wait = Math.max(
      ...keys.map((key, i) => {
        const row = this.failures.get(key);
        return row && row.count >= (i ? this.sourceLimit : this.accountLimit)
          ? row.until - Date.now()
          : 0;
      }),
    );
    if (wait > 0) throw new BudgetExceeded("login", wait);
  }
  failed(account: string, source: string) {
    for (const key of this.keys(account, source)) {
      const row = this.failures.get(key) ?? { count: 0, until: Date.now() + this.windowMs };
      row.count++;
      this.failures.set(key, row, row.until);
    }
  }
  succeeded(account: string) {
    this.failures.delete(`account:${identity(account)}`);
  }
}
