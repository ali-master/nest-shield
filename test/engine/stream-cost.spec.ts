import { expect, it } from "vite-plus/test";
import { limitStreamCost } from "../../src/index.js";
it("cover stream cost behavior", async () => {
  async function* stream() {
    yield 1;
    yield 2;
  }
  const c = new AbortController(),
    s = limitStreamCost(stream(), 2, (v) => v, c);
  expect((await s.next()).value).toBe(1);
  await expect(s.next()).rejects.toThrow("cost");
  expect(c.signal.aborted).toBe(true);
});
