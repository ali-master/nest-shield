import { expect, it } from "vite-plus/test";
import { dependencyAdmission, DependencyHealth } from "../../src/index.js";
it("isolate unrelated dependency failures", async () => {
  const h = new DependencyHealth({ checkout: ["db"], search: [] }, 1);
  h.record("checkout", true);
  h.record("db", false);
  expect(dependencyAdmission(h, ["checkout"])).toEqual({ allowed: false, blocked: ["checkout"] });
  expect(dependencyAdmission(h, ["search"]).allowed).toBe(false);
  expect(dependencyAdmission(h, ["search"], true).allowed).toBe(true);
  h.record("db", true);
  expect(dependencyAdmission(h, ["checkout"]).allowed).toBe(true);
  expect(dependencyAdmission(h, ["absent"], true).allowed).toBe(false);
});
