import { expect, it } from "vite-plus/test";
import { progressiveRollout } from "../../src/index.js";
it("cover progressive behavior", async () => {
  const seen: number[] = [];
  await expect(
    progressiveRollout(
      [5, 50, 100],
      async (n) => {
        seen.push(n);
      },
      async (n) => n < 50,
    ),
  ).rejects.toThrow("Unhealthy");
  expect(seen).toEqual([5, 50, 5]);
  await expect(
    progressiveRollout(
      [1],
      async () => {},
      async () => true,
    ),
  ).rejects.toThrow("Invalid");
});
