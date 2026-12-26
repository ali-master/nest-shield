import { expect, it } from "vite-plus/test";
import { WeightedQueue } from "../../src/index.js";
it("cover weighted queue behavior", async () => {
  const q = new WeightedQueue<string>(new Map([["a", 2]]), 3);
  q.push("a", "a1");
  q.push("a", "a2");
  q.push("b", "b");
  expect(() => q.push("c", "c")).toThrow("queue");
  expect([q.take(), q.take(), q.take()]).toEqual(["a1", "a2", "b"]);
});
