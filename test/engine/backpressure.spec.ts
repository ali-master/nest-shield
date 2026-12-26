import { expect, it } from "vite-plus/test";
import { consumeWithBackpressure } from "../../src/index.js";
it("holds further reads until a worker settles and closes the producer on failure", async () => {
  let pulled = 0,
    closed = false;
  async function* source() {
    try {
      while (pulled < 6) yield ++pulled;
    } finally {
      closed = true;
    }
  }
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  const done = consumeWithBackpressure(source(), 2, async (n) => {
    await wait;
    if (n === 1) throw new Error("offline");
  });
  await new Promise((resolve) => setImmediate(resolve));
  expect(pulled).toBe(2);
  release();
  await expect(done).rejects.toThrow("offline");
  expect(pulled).toBe(2);
  expect(closed).toBe(true);
  const seen: number[] = [];
  await consumeWithBackpressure(source(), 1, async (n) => {
    seen.push(n);
  });
  expect(seen).toEqual([3, 4, 5, 6]);
});
