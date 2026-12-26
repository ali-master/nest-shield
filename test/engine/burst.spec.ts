import { it, expect, vi } from "vite-plus/test";
import { BurstLimit } from "../../src/index.js";
it("spends normal points first and preserves longer burst windows", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(100);
  try {
    const burst = new BurstLimit({ limit: 3, windowMs: 10 }, { limit: 2, windowMs: 100 });
    expect(burst.consume("a", 4)).toMatchObject({ regular: 3, excess: 1, burstRemaining: 1 });
    expect(() => burst.consume("a", 2)).toThrow("burst");
    expect(burst.consume("a").burstRemaining).toBe(0);
    now.mockReturnValue(110);
    expect(() => burst.consume("a", 4)).toThrow("burst");
    expect(burst.consume("a", 3).remaining).toBe(0);
    now.mockReturnValue(200);
    expect(burst.consume("a", 5).excess).toBe(2);
  } finally {
    now.mockRestore();
  }
});
