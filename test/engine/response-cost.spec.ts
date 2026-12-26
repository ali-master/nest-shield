import { expect, it } from "vite-plus/test";
import { ResponseCharger, WindowBudget } from "../../src/index.js";
it("posts only valid billable responses", async () => {
  const quota = new WindowBudget({ limit: 4, windowMs: 60000 }, "bytes");
  const charge = new ResponseCharger(
    (r) => (r.status >= 500 ? 0 : Math.ceil(r.bytes / 1024) + Math.floor(r.durationMs / 100)),
    (k, n) => quota.consume(k, n),
  );
  const row = { status: 200, bytes: 1025, durationMs: 200 };
  expect(await charge.record("u", row)).toBe(4);
  expect(await charge.record("u", { ...row, status: 503 })).toBe(0);
  await expect(charge.record("u", row)).rejects.toThrow("bytes");
  await expect(charge.record("u", { ...row, bytes: -1 })).rejects.toThrow("Invalid response");
});
