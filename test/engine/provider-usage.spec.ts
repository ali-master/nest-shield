import { expect, it, onTestFinished } from "vite-plus/test";
import { reconcileTokens, UsageJournal, UsageReconciliation } from "../../src/index.js";
import { DatabaseSync } from "node:sqlite";
function database() {
  const db = new DatabaseSync(":memory:");
  onTestFinished(() => db.close());
  return db;
}
const charge = { id: "e1", tenant: "a", account: "b", units: 3, at: 1 };
it("compares before settlement", () => {
  const db = database();
  new UsageJournal(db).append(charge);
  const ledger = new UsageReconciliation(db);
  const run = (output: number, apply = false) =>
    reconcileTokens(ledger, "e1", "model", "request", { input: 2, output }, apply);
  expect(run(4)).toBe(3);
  expect(run(4, true)).toBe(3);
  expect(run(4, true)).toBe(0);
  expect(() => run(5, true)).toThrow("conflict");
  expect(() => run(-1)).toThrow("Invalid");
});
