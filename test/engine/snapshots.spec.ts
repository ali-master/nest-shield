import { expect, it, vi } from "vite-plus/test";
import { RestorableLedger } from "../../src/index.js";
it("restores independent state after validating all records", () => {
  vi.useFakeTimers();
  try {
    const a = new RestorableLedger();
    const b = new RestorableLedger();
    const hit = (ledger: RestorableLedger) =>
      ledger.consume({ user: "x" }, [{ id: "api", by: ["user"], period: 1000, limit: 1 }]);
    hit(a);
    const data = a.snapshot();
    b.restore(data);
    data.rows[0][1].used = -1;
    expect(() => b.restore(data)).toThrow(Error);
    expect(() => hit(b)).toThrow("api");
    vi.advanceTimersByTime(1001);
    b.restore(a.snapshot());
    expect(hit(b)[0].used).toBe(1);
  } finally {
    vi.useRealTimers();
  }
});
