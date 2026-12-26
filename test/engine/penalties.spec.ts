import { it, expect, vi } from "vite-plus/test";
import { ProgressivePenalties } from "../../src/index.js";
it("doubles confirmed violations, caps restrictions and forgets quiet identities", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(10);
  try {
    const p = new ProgressivePenalties(10, 25, 100);
    expect(p.violate("x")).toBe(10);
    expect(() => p.check("x")).toThrow("penalty");
    p.check("y");
    now.mockReturnValue(20);
    p.check("x");
    expect(p.violate("x")).toBe(20);
    expect(p.violate("x")).toBe(25);
    now.mockReturnValue(145);
    expect(p.violate("x")).toBe(10);
  } finally {
    now.mockRestore();
  }
});
