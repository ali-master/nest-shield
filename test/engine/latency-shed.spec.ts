import { expect, it } from "vite-plus/test";
import { latencyPressure } from "../../src/index.js";
it("cover latency shed behavior", async () => {
  expect(latencyPressure([...Array(98).fill(1), 100, 100], 10, 50)).toEqual({
    p95: 1,
    p99: 100,
    shed: true,
  });
  expect(latencyPressure([1, 2], 2, 5).shed).toBe(false);
  expect(() => latencyPressure([], 2, 5)).toThrow("sample");
});
