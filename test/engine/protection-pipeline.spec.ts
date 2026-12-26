import { expect, it } from "vite-plus/test";
import { protectWork } from "../../src/index.js";
it("cover protection pipeline behavior", async () => {
  const log: number[] = [];
  expect(
    await protectWork(
      1,
      [
        async (c, next) => {
          log.push(c);
          try {
            return await next();
          } finally {
            log.push(3);
          }
        },
      ],
      async () => {
        log.push(2);
        return 4;
      },
    ),
  ).toBe(4);
  expect(log).toEqual([1, 2, 3]);
  await expect(
    protectWork(
      {},
      [
        async (_, next) => {
          await next();
          return next();
        },
      ],
      async () => 1,
    ),
  ).rejects.toThrow("Repeated");
});
