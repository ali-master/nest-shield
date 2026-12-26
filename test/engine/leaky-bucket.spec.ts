import { expect, it } from "vite-plus/test";
import { LeakyBucket } from "../../src/index.js";
it("paces starts and respects aborted work", async () => {
  const b = new LeakyBucket(25);
  const calls: number[] = [];
  const work = async () => calls.push(performance.now());
  await Promise.all([b.run(work), b.run(work)]);
  expect(calls[1] - calls[0]).toBeGreaterThanOrEqual(24);
  await expect(b.run(work, AbortSignal.abort())).rejects.toMatchObject({ name: "AbortError" });
  expect(calls).toHaveLength(2);
});
