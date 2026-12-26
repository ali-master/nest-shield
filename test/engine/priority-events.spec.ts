import { expect, it } from "vite-plus/test";
import { PriorityEvents } from "../../src/index.js";
it("preserve fifo ties and evict expired events", async () => {
  let time = 1;
  const q = new PriorityEvents<string>(3, () => time);
  q.push("old", 10, 2);
  q.push("first", 1, 5);
  q.push("second", 1, 5);
  expect(() => q.push("full", 0, 5)).toThrow("events");
  time = 3;
  q.push("fast", 2, 3);
  expect([q.next(), q.next(), q.next(), q.next()]).toEqual(["fast", "first", "second", undefined]);
});
