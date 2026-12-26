import { expect, it } from "vite-plus/test";
import { retryOperation, retryAfterMs } from "../../src/index.js";
it("reject retries beyond the allowed wait", async () => {
  expect(retryAfterMs("5")).toBe(5000);
  expect(retryAfterMs(new Date(5000).toUTCString(), 0)).toBe(5000);
  expect(retryAfterMs("-1")).toBe(0);
  let calls = 0;
  await expect(
    retryOperation(
      async () => {
        calls++;
        throw new Error("busy");
      },
      { shouldRetry: () => true, retryAfter: () => "100", maxDelayMs: 1000 },
    ),
  ).rejects.toThrow("busy");
  expect(calls).toBe(1);
});
