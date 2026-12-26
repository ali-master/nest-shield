import { it, expect, vi } from "vite-plus/test";
import { IdempotencyStore } from "../../src/index.js";
it("shares work, isolates results and rejects a different payload", async () => {
  const store = new IdempotencyStore<{ n: number }>(100, 1);
  let n = 0;
  const call = (hash = "one") => store.execute("user:write", "k", hash, async () => ({ n: ++n }));
  const a = call(),
    b = call();
  await expect(call("other")).rejects.toThrow("conflict");
  (await a).n = 10;
  expect((await b).n).toBe(1);
  expect((await call()).n).toBe(1);
  await expect(store.execute("else", "k", "one", async () => ({ n: 0 }))).rejects.toThrow(
    "capacity",
  );
  const time = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 101);
  try {
    expect((await call()).n).toBe(2);
  } finally {
    time.mockRestore();
  }
});
it("does not cache errors or ineligible results", async () => {
  const store = new IdempotencyStore<number>(20);
  await expect(
    store.execute("op", "x", "a", async () => {
      throw new Error("failed");
    }),
  ).rejects.toThrow("failed");
  expect(
    await store.execute(
      "op",
      "x",
      "a",
      async () => 1,
      () => false,
    ),
  ).toBe(1);
  expect(await store.execute("op", "x", "a", async () => 2)).toBe(2);
});
