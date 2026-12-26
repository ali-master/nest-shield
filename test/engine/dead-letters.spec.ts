import { expect, it, onTestFinished } from "vite-plus/test";
import { UsageOutbox, DeliveryWorker, DeadLetters } from "../../src/index.js";
import { DatabaseSync } from "node:sqlite";
function database() {
  const db = new DatabaseSync(":memory:");
  onTestFinished(() => db.close());
  return db;
}
const charge = { id: "e1", tenant: "a", account: "b", units: 3, at: 1 };
it("makes exhausted events retryable exactly once per rejection", async () => {
  const db = database();
  new UsageOutbox(db).append(charge);
  const dead = new DeadLetters(db);
  const worker = new DeliveryWorker(db, "https://delivery.test", {
    send: async () => new Response(null, { status: 500 }),
    maxAttempts: 1,
  });
  expect(await worker.deliverOne()).toBe("dead");
  expect(dead.list()[0].id).toBe("e1");
  expect(dead.requeue("e1")).toBe(true);
  expect(dead.requeue("e1")).toBe(false);
  expect(dead.list()).toHaveLength(0);
});
