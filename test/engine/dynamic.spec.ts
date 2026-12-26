import { it, expect } from "vite-plus/test";
import { CapacityRate, QuotaLedger } from "../../src/index.js";
it("smooths overload and enforces a lower budget without clearing prior usage", () => {
  const rate = new CapacityRate(2, 10, 0.5);
  expect(rate.limit).toBe(2);
  expect(rate.observe(0, 8)).toBe(10);
  const ledger = new QuotaLedger();
  const spend = (n: number) =>
    ledger.consume(
      { user: "x" },
      [rate.apply({ id: "search", by: ["user"], period: 10000, limit: 10 })],
      n,
    );
  spend(7);
  expect(rate.observe(10, 8)).toBe(6);
  expect(() => spend(1)).toThrow("search");
  expect(rate.observe(0, 8)).toBe(8);
  spend(1);
  expect(() => rate.observe(1, 0)).toThrow("reading");
});
