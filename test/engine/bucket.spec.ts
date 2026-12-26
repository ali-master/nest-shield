import { expect, it, vi } from "vite-plus/test";
import { TokenBucket, BudgetExceeded } from "../../src/index.js";
it("replenishes continuously without exceeding capacity", () => {
  vi.useFakeTimers();
  try {
    const b = new TokenBucket(4, 2, 1000, 1);
    expect(b.consume("a", 4)).toBe(0);
    vi.advanceTimersByTime(499);
    expect(() => b.consume("a")).toThrow(BudgetExceeded);
    vi.advanceTimersByTime(1);
    expect(b.consume("a")).toBe(0);
    expect(() => b.consume("b")).toThrow("capacity");
    vi.advanceTimersByTime(2000);
    expect(b.consume("b")).toBe(3);
  } finally {
    vi.useRealTimers();
  }
});
