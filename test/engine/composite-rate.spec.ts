import { expect, it } from "vite-plus/test";
import { CompositeRateLimit, SlidingWindowLog, TokenBucket } from "../../src/index.js";
it("commits charges only when every policy accepts", () => {
  const fast = new TokenBucket(3, 1, 60000),
    slow = new SlidingWindowLog(1, 60000);
  const rule = new CompositeRateLimit(fast, slow);
  expect(rule.consume("u")).toEqual([2, 0]);
  expect(() => rule.consume("u")).toThrow("sliding log");
  expect(fast.consume("u", 2)).toBe(0);
  expect(() => new CompositeRateLimit(fast, fast)).toThrow("distinct");
});
