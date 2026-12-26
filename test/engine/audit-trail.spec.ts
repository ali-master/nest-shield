import { expect, it, onTestFinished } from "vite-plus/test";
import { AuditTrail } from "../../src/index.js";
import { DatabaseSync } from "node:sqlite";
function database() {
  const db = new DatabaseSync(":memory:");
  onTestFinished(() => db.close());
  return db;
}
it("reads persisted events", () => {
  const db = database();
  const a = new AuditTrail(db);
  a.append("u", "allow", { password: "secret" }, 1);
  a.append("b", "deny", {}, 2);
  const b = new AuditTrail(db);
  expect(b.search("u")).toMatchObject([{ data: { password: "[redacted]" } }]);
  expect(b.search("u", 2)).toEqual([]);
  expect(() => a.search("b", 0, 1001)).toThrow("search");
});
