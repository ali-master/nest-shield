import { it, expect } from "vite-plus/test";
import { hedgeRead } from "../../src/index.js";
it("issues at most one hedge and cancels only the loser", async () => {
  const signals: AbortSignal[] = [];
  const value = await hedgeRead({ safe: true, delayMs: 5 }, async (signal, i) => {
    signals.push(signal);
    if (i === 1) return new Promise<number>(() => {});
    return i;
  });
  expect(value).toBe(2);
  expect(signals.map((s) => s.aborted)).toEqual([true, false]);
  expect(await hedgeRead({ safe: true, delayMs: 100 }, async (_, i) => i)).toBe(1);
  const controller = new AbortController();
  const call = hedgeRead(
    { safe: true, delayMs: 100, signal: controller.signal },
    async () => new Promise(() => {}),
  );
  controller.abort(new Error("stop"));
  await expect(call).rejects.toThrow("stop");
  await expect(
    hedgeRead({ safe: true, delayMs: 10 }, async () => {
      throw new Error("failed");
    }),
  ).rejects.toThrow("failed");
});
