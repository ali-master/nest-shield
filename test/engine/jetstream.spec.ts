import { expect, it } from "vite-plus/test";
import { jetstreamWork, ConcurrencyLimit } from "../../src/index.js";
it("acknowledge success and defer failed work", async () => {
  const calls: string[] = [];
  const msg = {
    working() {
      calls.push("working");
    },
    ack() {
      calls.push("ack");
    },
    nak() {
      calls.push("nak");
    },
  };
  const c = new ConcurrencyLimit(1);
  await jetstreamWork(c, msg, 5, () => new Promise((r) => setTimeout(r, 20)));
  expect(calls).toContain("working");
  expect(calls.at(-1)).toBe("ack");
  await expect(
    jetstreamWork(c, msg, 5, async () => {
      throw Error("bad");
    }),
  ).rejects.toThrow("bad");
  expect(calls.at(-1)).toBe("nak");
  expect(c.running).toBe(0);
});
