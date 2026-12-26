import { ConcurrencyLimit } from "./concurrency.js";
import { WindowBudget, positive } from "./window.js";
import { QuotaLedger } from "./quotas.js";
import { PayloadLimit } from "./payload.js";
export function benchmarkProtection(iterations = 10000) {
  if (positive(iterations, "iterations") > 1000000) throw new RangeError("Too many iterations");
  const limit = iterations + 100;
  const window = new WindowBudget({ limit, windowMs: 60000 }, "test");
  const pool = new ConcurrencyLimit(1);
  const ledger = new QuotaLedger();
  const payload = new PayloadLimit(1024, 5);
  const rules = [{ id: "quota", limit, period: 60000, by: ["user"] as const }];
  const subject = { user: "sample" };
  const tasks: Record<string, () => unknown> = {
    baseline: () => subject.user,
    window: () => window.consume(subject.user),
    concurrency: () => pool.acquire(subject.user)(),
    quota: () => ledger.consume(subject, rules),
    payload: () => payload.parse('{"sample":true}'),
  };
  let baseline = 0;
  return Object.entries(tasks).map(([name, run]) => {
    for (let i = 0; i < 100; i++) run();
    const start = process.hrtime.bigint();
    for (let i = 0; i < iterations; i++) run();
    const nsPerOp = Number(process.hrtime.bigint() - start) / iterations;
    if (name === "baseline") baseline = nsPerOp;
    return { name, iterations, nsPerOp, overheadNs: nsPerOp - baseline };
  });
}
