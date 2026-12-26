import { expect, it } from "vite-plus/test";
import { incidentHistory } from "../../src/index.js";
it("sort relevant incident events chronologically", async () => {
  const rec = { service: "api", at: 4, kind: "recovery" as const, detail: "ok" };
  expect(
    incidentHistory(["api"], 2, 4, [
      rec,
      { ...rec, at: 1 },
      { ...rec, service: "auth" },
      { ...rec, kind: "failure", at: 3 },
      { ...rec, kind: "policy", at: 2 },
    ]).map((x) => x.kind),
  ).toEqual(["policy", "failure", "recovery"]);
  expect(() => incidentHistory([], 4, 1, [])).toThrow("interval");
});
