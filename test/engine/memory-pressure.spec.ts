import { expect, it } from "vite-plus/test";
import { memoryCapacity } from "../../src/index.js";
it("cover memory pressure behavior", async () => {
  expect(memoryCapacity(10, 100, 200, { heapUsed: 20, rss: 200 })).toBe(0);
  expect(memoryCapacity(10, 100, 200, { heapUsed: 30, rss: 30 })).toBe(10);
  expect(memoryCapacity(10, 100, 200, { heapUsed: 30, rss: 30 }, 1)).toBe(0);
});
