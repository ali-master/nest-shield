import { randomBytes, createHmac } from "node:crypto";
import { z } from "zod";
import { expect, it } from "vite-plus/test";
import { ReplayGuard, WebhookProtection } from "../../src/index.js";
it("validates signatures, age, shape and event IDs independently of delivery nonces", () => {
  const key = randomBytes(32);
  const web = new WebhookProtection("invoices", new ReplayGuard(key), (x) =>
    z.object({ id: z.string(), total: z.number() }).parse(x),
  );
  function send(nonce: string, timestamp = Date.now()) {
    const body = Buffer.from('{"id":"ev1","total":10}');
    const signature = createHmac("sha256", key)
      .update(`${JSON.stringify(["invoices", nonce, timestamp])}\n`)
      .update(body)
      .digest("hex");
    return { body, nonce, timestamp, signature };
  }
  expect(() => web.accept({ ...send("a"), signature: "bad" })).toThrow("signature");
  expect(() => web.accept(send("a", 1))).toThrow("timestamp");
  expect(web.accept(send("a")).total).toBe(10);
  expect(() => web.accept(send("b"))).toThrow("duplicate webhook");
});
