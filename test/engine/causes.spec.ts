import { it, expect } from "vite-plus/test";
import { DependencyHealth, likelyCauses } from "../../src/index.js";
it("correlates transitive dependencies with preceding incidents", () => {
  const health = new DependencyHealth({ api: ["orders"], orders: ["db"], unrelated: [] });
  for (const key of ["orders", "db", "unrelated"]) health.record(key, false);
  const signals = [40, 50, 100, 101].map((at) => ({ service: "db", at }));
  expect(likelyCauses(health, "api", 100, signals, 50)).toEqual([
    { service: "db", signals: 2, failureRate: 1, firstAt: 50 },
    { service: "orders", signals: 0, failureRate: 1, firstAt: null },
  ]);
  expect(() => likelyCauses(health, "missing", 100, [])).toThrow("Unknown service");
});
