import { expect, it } from "vite-plus/test";
import { consumeOrIsolate } from "../../src/index.js";
it("acknowledge only after durable quarantine", async () => {
  const bad = async () => {
    throw Error("bad");
  };
  const m = { id: "a", delivery: 1, payload: 3 };
  await expect(consumeOrIsolate(m, 2, bad, async () => {})).rejects.toThrow("bad");
  m.delivery++;
  await expect(
    consumeOrIsolate(m, 2, bad, async () => {
      throw Error("storage");
    }),
  ).rejects.toThrow("storage");
  expect(await consumeOrIsolate(m, 2, bad, async () => {})).toBe("isolated");
});
