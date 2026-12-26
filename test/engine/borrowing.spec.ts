import { expect, it, vi } from "vite-plus/test";
import { QuotaBorrowing } from "../../src/index.js";
it("protects the retained share and resets loans together", () => {
  vi.useFakeTimers();
  try {
    const b = new QuotaBorrowing(
      { a: { limit: 5, lend: 0, borrow: 3 }, b: { limit: 8, lend: 4, borrow: 0 } },
      1000,
    );
    expect(b.consume("a", 8).borrowed).toBe(3);
    expect(() => b.consume("a")).toThrow("reserve");
    expect(b.consume("b", 5).used).toBe(5);
    expect(() => b.consume("b")).toThrow("reserve");
    vi.advanceTimersByTime(1000);
    expect(b.consume("b", 8).borrowed).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
