import { it, expect, vi } from "vite-plus/test";
import { LoginProtection } from "../../src/index.js";
it("blocks failures across sources and accounts without clearing a source on success", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(100);
  try {
    const auth = new LoginProtection(2, 2, 100);
    auth.failed("x", "a");
    auth.failed("x", "b");
    expect(() => auth.check("x", "c")).toThrow("login");
    auth.succeeded("x");
    auth.check("x", "c");
    auth.failed("y", "a");
    auth.succeeded("y");
    expect(() => auth.check("z", "a")).toThrow("login");
    now.mockReturnValue(200);
    auth.check("z", "a");
  } finally {
    now.mockRestore();
  }
});
