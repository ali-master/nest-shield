import { expect, vi, it } from "vite-plus/test";
import { StaleFallback } from "../../src/index.js";
it("serves only approved copies in the same scope during outages", async () => {
  const time = vi.spyOn(Date, "now").mockReturnValue(10);
  try {
    const cache = new StaleFallback<{ n: number }>(
      100,
      (e) => e instanceof Error && e.message === "offline",
    );
    const read = (scope: string, msg = "offline", allowed = true) =>
      cache.read(
        scope,
        "item",
        async () => {
          throw new Error(msg);
        },
        () => allowed,
      );
    const result = await cache.read(
      "a",
      "item",
      async () => ({ n: 1 }),
      () => true,
    );
    result.value.n = 7;
    expect(await read("a")).toEqual({ value: { n: 1 }, stale: true });
    await expect(read("b")).rejects.toThrow("offline");
    await expect(read("a", "denied")).rejects.toThrow("denied");
    await expect(read("a", "offline", false)).rejects.toThrow("offline");
    time.mockReturnValue(110);
    await expect(read("a")).rejects.toThrow("offline");
  } finally {
    time.mockRestore();
  }
});
