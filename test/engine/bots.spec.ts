import { expect, vi, it } from "vite-plus/test";
import { BotDetector } from "../../src/index.js";
it("requires multiple bot signals, resets counts and isolates callers", () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(100);
  try {
    const bots = new BotDetector(2, 10);
    expect(bots.observe("a", "list", "SearchBot").suspicious).toBe(false);
    expect(bots.observe("a", "list", "browser")).toMatchObject({ risk: 60, suspicious: true });
    expect(bots.observe("b", "list", "browser").risk).toBe(0);
    clock.mockReturnValue(110);
    expect(bots.observe("a", "list").reasons).toEqual(["agent"]);
  } finally {
    clock.mockRestore();
  }
});
