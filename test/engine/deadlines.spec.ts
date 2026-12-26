import { expect, it } from "vite-plus/test";
import { withRequestDeadline, deadlineHeaders } from "../../src/index.js";
it("prevent extending parent deadlines", async () => {
  const end = Date.now() + 5000;
  await withRequestDeadline(10000, String(end), async () => {
    await withRequestDeadline(20000, undefined, async () => {
      expect(deadlineHeaders()["x-shield-deadline"]).toBe(String(end));
    });
  });
  expect(() => withRequestDeadline(5, "1", async () => 1)).toThrow("expired");
  expect(() => deadlineHeaders()).toThrow("Missing");
});
