import { expect, it, vi } from "vite-plus/test";
import { SlidingWindowCounter } from "../../src/index.js";
it("weights the prior interval by overlap", () => {
  vi.useFakeTimers({ now: 0 });
  try {
    const b = new SlidingWindowCounter(10, 1000);
    b.consume("x", 10);
    vi.advanceTimersByTime(1400);
    expect(() => b.consume("x", 5)).toThrow("sliding counter");
    expect(b.consume("x", 4)).toBe(0);
    vi.advanceTimersByTime(2000);
    expect(b.consume("x")).toBe(9);
  } finally {
    vi.useRealTimers();
  }
});
