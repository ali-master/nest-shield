import { expect, it } from "vite-plus/test";
import { PolicyBook } from "../../src/index.js";
import type { PolicyDocument } from "../../src/index.js";
const policy = (limit: number): PolicyDocument => ({
  rules: [{ id: "requests", by: ["user"], period: 60000, limit }],
});

it("keeps immutable snapshots and restores through a new revision", () => {
  const book = new PolicyBook(policy(1), 2);
  const second = book.publish(policy(2), 1);
  second.policy.rules[0].limit = 100;
  expect(book.current.policy.rules[0].limit).toBe(2);
  expect(() => book.publish(policy(5), 1)).toThrow("Stale");
  expect(() => book.publish(policy(0))).toThrow("too_small");
  expect(book.restore(1)).toMatchObject({ version: 3, restoredFrom: 1, policy: policy(1) });
  expect(book.history().map((r) => r.version)).toEqual([2, 3]);
  expect(() => book.restore(1)).toThrow("Unknown revision");
});
