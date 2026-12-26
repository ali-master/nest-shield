import { setTimeout as delay } from "node:timers/promises";
import { expect, it, onTestFinished } from "vite-plus/test";
import { DeliveryWorker, UsageOutbox } from "../../src/index.js";
import { DatabaseSync } from "node:sqlite";
function database() {
  const db = new DatabaseSync(":memory:");
  onTestFinished(() => db.close());
  return db;
}
const charge = { id: "e1", tenant: "a", account: "b", units: 3, at: 1 };
it("leases one delivery and retries errors", async () => {
  const db = database();
  new UsageOutbox(db).append(charge);
  let calls = 0;
  const worker = new DeliveryWorker(db, "https://webhook.test", {
    backoffMs: 10,
    send: async () => {
      calls++;
      return new Response(null, { status: calls === 1 ? 503 : 204 });
    },
  });
  expect(await Promise.all([worker.deliverOne(), worker.deliverOne()])).toEqual([
    "pending",
    "idle",
  ]);
  await delay(20);
  expect(await worker.deliverOne()).toBe("sent");
  expect(await worker.deliverOne()).toBe("idle");
  expect(() => new DeliveryWorker(db, "http://bad.test")).toThrow("HTTPS");
});
