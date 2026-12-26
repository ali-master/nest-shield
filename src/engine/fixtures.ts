import { PolicyBook } from "./policies.js";
import type { PolicyDocument } from "./policies.js";
import { QuotaLedger } from "./quotas.js";
import type { QuotaSubject } from "./quotas.js";
import { PolicyRuntime } from "./runtime.js";
import { BudgetExceeded } from "./window.js";
export function policyFixture(policy: PolicyDocument, start = 0) {
  let time = 0;
  function advance(ms: number) {
    if (!Number.isSafeInteger(ms) || ms < 0 || time + ms > 8640000000000000)
      throw new RangeError("Invalid clock advance");
    time += ms;
    return time;
  }
  advance(start);
  const now = () => time;
  const book = new PolicyBook(policy, 100, now);
  const ledger = new QuotaLedger(10000, undefined, now);
  const runtime = new PolicyRuntime(book, ledger, now);
  function request(subject: QuotaSubject, units = 1) {
    try {
      runtime.admit(subject, units);
      return true;
    } catch (error) {
      if (error instanceof BudgetExceeded) return false;
      throw error;
    }
  }
  return { book, ledger, runtime, now, advance, request };
}
