import { expect, it } from "vite-plus/test";
import { PriorityQueueWithAging } from "../../src/index.js";
it("cover priority aging behavior", async () => {
  let t = 0;
  const q = new PriorityQueueWithAging(100, 4, () => t);
  q.push("low", 0);
  q.push("high", 2);
  expect(q.take()).toBe("high");
  t = 300;
  q.push("later", 2);
  expect(q.take()).toBe("low");
});
