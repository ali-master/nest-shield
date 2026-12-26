import { expect, it } from "vite-plus/test";
import { requestPath } from "../../src/index.js";
it("isolate traces and retain parent relationships", async () => {
  const a = { trace: "a", id: "x", service: "api", start: 1, end: 8 };
  const b = { ...a, id: "y", parent: "x", service: "db", start: 3 };
  const rows = requestPath("a", [b, { ...b, trace: "b" }, a]);
  expect(rows.map((r) => r.service)).toEqual(["api", "db"]);
  expect(rows[1]).toMatchObject({ duration: 5, caller: "api" });
  expect(() => requestPath("a", [a, a])).toThrow("span");
});
