import { expect, it } from "vite-plus/test";
import { WebhookKeys } from "../../src/index.js";
import { randomBytes } from "node:crypto";
it("rotates without invalidating accepted previous keys", () => {
  const a = randomBytes(32),
    b = randomBytes(32);
  const old = new WebhookKeys("a", { a });
  const next = new WebhookKeys("b", { a, b });
  const signed = old.headers("event");
  expect(next.verify("event", signed)).toBe(true);
  expect(next.verify("other", signed)).toBe(false);
  expect(new WebhookKeys("b", { b }).verify("event", signed)).toBe(false);
  expect(old.verify("event", { ...signed, "x-shield-time": "1" })).toBe(false);
});
