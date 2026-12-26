import { expect, it, onTestFinished } from "vite-plus/test";
import { UsageOutbox } from "../../src/index.js";
import { DatabaseSync } from "node:sqlite";
function database() {
  const db = new DatabaseSync(":memory:");
  onTestFinished(() => db.close());
  return db;
}
const charge = { id: "e1", tenant: "a", account: "b", units: 3, at: 1 };
it("commits or rolls back both rows", () => {
  const db = database();
  const out = new UsageOutbox(db);
  out.append(charge);
  expect(db.prepare("SELECT id FROM shield_outbox").all()).toEqual([{ id: "e1" }]);
  db.exec(
    "CREATE TRIGGER broken BEFORE INSERT ON shield_outbox BEGIN SELECT RAISE(ABORT,'disk error');END;",
  );
  expect(() => out.append({ ...charge, id: "e2" })).toThrow("disk error");
  expect(out.total("a")).toBe(3);
});
