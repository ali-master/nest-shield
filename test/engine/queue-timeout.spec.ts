import { expect, it } from "vite-plus/test";
import { queueTimeout } from "../../src/index.js";
it("cover queue timeout behavior", async () => {
  expect(queueTimeout(500, 350, 100, 2, 4)).toBe(250);
  expect(queueTimeout(500, 350, 100, 1, 4)).toBe(0);
  expect(queueTimeout(500, 20, 100, 1, 0)).toBe(0);
});
