import { expect, it, vi } from "vite-plus/test";
import { SlidingWindowLog } from "../../src/index.js";
it("expires only the oldest weighted entries", () => {
  vi.useFakeTimers();
  try {
    const b = new SlidingWindowLog(5, 1000);
    b.consume("u", 3);
    vi.advanceTimersByTime(500);
    b.consume("u", 2);
    expect(() => b.consume("u", 4)).toThrow("sliding log");
    vi.advanceTimersByTime(500);
    expect(b.consume("u", 3)).toBe(0);
    expect(() => b.consume("u")).toThrow("sliding log");
  } finally {
    vi.useRealTimers();
  }
});
