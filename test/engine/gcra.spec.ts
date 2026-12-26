import { expect, it, vi } from "vite-plus/test";
import { Gcra } from "../../src/index.js";
it("uses the virtual deadline for weighted bursts", () => {
  vi.useFakeTimers();
  try {
    const rate = new Gcra(100, 3);
    expect(rate.consume("u", 3)).toBe(0);
    vi.advanceTimersByTime(99);
    expect(() => rate.consume("u")).toThrow("gcra");
    vi.advanceTimersByTime(1);
    expect(rate.consume("u")).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
