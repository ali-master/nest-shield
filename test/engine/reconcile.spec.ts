import { expect, it, onTestFinished } from "vite-plus/test";
import { UsageJournal, UsageReconciliation } from "../../src/index.js";
import { DatabaseSync } from "node:sqlite";
function database() {
  const db = new DatabaseSync(":memory:");
  onTestFinished(() => db.close());
  return db;
}
const charge = { id: "e1", tenant: "a", account: "b", units: 3, at: 1 };
it("keeps history and prevents duplicate corrections", () => {
  const db = database();
  const journal = new UsageJournal(db);
  journal.append(charge);
  const rec = new UsageReconciliation(db);
  expect(rec.difference("e1", 1)).toBe(-2);
  expect(rec.correct("r", "e1", 1)).toBe(-2);
  expect(rec.correct("r", "e1", 1)).toBe(0);
  expect(() => rec.correct("r", "e1", 2)).toThrow("conflict");
  expect(journal.total("a")).toBe(3);
  expect(rec.difference("e1", 1)).toBe(0);
});
