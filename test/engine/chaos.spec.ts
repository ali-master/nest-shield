import { it, expect, vi } from "vite-plus/test";
import { faultSequence } from "../../src/index.js";
it("replays failures in call order then passes through", async () => {
  const call = faultSequence([{ error: new Error("offline") }, { delayMs: 1 }]);
  const read = vi.fn<() => Promise<number>>(async () => 42);
  await expect(call(read)).rejects.toThrow("offline");
  await expect(call(read)).resolves.toBe(42);
  await expect(call(read)).resolves.toBe(42);
  expect(read).toHaveBeenCalledTimes(2);
});
it("aborts injected latency before reaching the dependency", async () => {
  const abort = new AbortController();
  const read = vi.fn<() => Promise<number>>(async () => 1);
  const call = faultSequence([{ delayMs: 60000 }]);
  const pending = call(read, abort.signal);
  abort.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(read).not.toHaveBeenCalled();
  expect(() => faultSequence([{ delayMs: -1 }])).toThrow(RangeError);
});
