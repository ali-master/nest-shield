import { expect, it } from "vite-plus/test";
import { AdaptivePrefetch } from "../../src/index.js";
it("halve on congestion and recover gradually", async () => {
  const p = new AdaptivePrefetch(4);
  const c = { prefetch: async (n: number) => n };
  expect(await p.update(c, true, 9)).toBe(2);
  expect(await p.update(c, true, 9)).toBe(3);
  await expect(
    p.update(
      {
        prefetch: async () => {
          throw Error("closed");
        },
      },
      true,
      9,
    ),
  ).rejects.toThrow("closed");
  expect(await p.update(c, false, 9)).toBe(1);
  expect(await p.update(c, true, 0)).toBe(1);
});
