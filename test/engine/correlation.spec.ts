import { it, expect, vi } from "vite-plus/test";
import { AlertCorrelation, BudgetExceeded } from "../../src/index.js";
it("suppresses repeats, surfaces escalation and expires old groups", () => {
  vi.useFakeTimers();
  try {
    const alerts = new AlertCorrelation(1000, 3);
    const timeout = () => alerts.record("db", "warn", "timeout");
    expect(timeout().notify).toBe(true);
    expect(timeout().notify).toBe(false);
    expect(alerts.record("db", "warn", "pool")).toMatchObject({
      total: 3,
      counts: { timeout: 2, pool: 1 },
      notify: true,
    });
    expect(alerts.record("db", "error", "timeout").notify).toBe(true);
    expect(() => alerts.record("api", "warn", "slow")).toThrow(BudgetExceeded);
    vi.advanceTimersByTime(1000);
    expect(timeout()).toMatchObject({ notify: true, total: 1 });
  } finally {
    vi.useRealTimers();
  }
});
