import { expect, it } from "vite-plus/test";
import { BacklogLimit } from "../../src/index.js";
it("reserve local capacity across async enqueues", async () => {
  const b = new BacklogLimit(1);
  const send = async () => 1;
  await expect(b.enqueue(async () => 1, send)).rejects.toThrow("backlog");
  expect(
    await b.enqueue(
      async () => 0,
      async () => {
        await expect(b.enqueue(async () => 0, send)).rejects.toThrow("backlog");
        return 3;
      },
    ),
  ).toBe(3);
  await expect(b.enqueue(async () => -1, send)).rejects.toThrow("depth");
});
