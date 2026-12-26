import { expect, it, onTestFinished } from "vite-plus/test";
import { EventInbox } from "../../src/index.js";
import { DatabaseSync } from "node:sqlite";
function database() {
  const db = new DatabaseSync(":memory:");
  onTestFinished(() => db.close());
  return db;
}
const charge = { id: "e1", tenant: "a", account: "b", units: 3, at: 1 };
it("rolls back failed handlers and isolates sources", () => {
  const db = database();
  const inbox = new EventInbox(db);
  expect(() =>
    inbox.accept("a", charge.id, () => {
      throw new Error("offline");
    }),
  ).toThrow("offline");
  expect(inbox.accept("a", charge.id, () => {})).toBe(true);
  expect(
    new EventInbox(db).accept("a", charge.id, () => {
      throw new Error("repeat");
    }),
  ).toBe(false);
  expect(inbox.accept("b", charge.id, () => {})).toBe(true);
});
