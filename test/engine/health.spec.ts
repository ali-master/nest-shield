import { it, expect } from "vite-plus/test";
import { DependencyHealth } from "../../src/index.js";
it("tracks downstream impact without looping and clears it on recovery", () => {
  const tracker = new DependencyHealth({ api: ["orders"], orders: ["db", "api"] }, 2);
  expect(tracker.snapshot().every((s) => s.status === "unknown")).toBe(true);
  tracker.record("db", false);
  tracker.record("orders", true);
  expect(tracker.snapshot().find((s) => s.name === "api")?.affectedBy).toEqual(["db"]);
  tracker.record("db", true);
  tracker.record("db", true);
  expect(tracker.snapshot().every((s) => s.affectedBy.length === 0)).toBe(true);
  expect(() => tracker.record("typo", false)).toThrow("sample");
});
