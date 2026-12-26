import { simulatePolicies, QuotaLedger, UsageMeter, PolicyBook } from "../../src/index.js";
import { expect, it } from "vite-plus/test";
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

it("keeps stable canary cohorts as a rollout expands and clears on promotion", () => {
  const book = new PolicyBook(policy(10));
  const select = (percent: number) => {
    book.stage(policy(2), { percent, by: "tenant", salt: "release" });
    return Array.from({ length: 100 }, (_, i) => book.resolve({ tenant: String(i) }).source);
  };
  const small = select(25);
  expect(select(25)).toEqual(small);
  expect(new Set(small).size).toBe(2);
  const large = select(80);
  expect(small.every((s, i) => s === "current" || large[i] === "canary")).toBe(true);
  expect(() => book.resolve({})).toThrow("identity");
  expect(() => select(101)).toThrow("percent");
  expect(select(100).every((s) => s === "canary")).toBe(true);
  book.publish(policy(2));
  expect(book.resolve({})).toMatchObject({ source: "current", policy: policy(2) });
});

it("compares a sequence from the same existing balance without metering it", () => {
  const meter = new UsageMeter();
  const ledger = new QuotaLedger(10, meter);
  const subject = { user: "a" };
  ledger.consume(subject, policy(2).rules);
  const changes = simulatePolicies(ledger, policy(2), policy(4), [
    { subject },
    { subject, units: 2 },
    { subject },
  ]);
  expect(changes.map((r) => r.changed)).toEqual([false, true, false]);
  expect(changes[1].current).toEqual({ allowed: false, reason: "requests" });
  expect(meter.snapshot()).toHaveLength(1);
  expect(ledger.consume(subject, policy(2).rules)[0].used).toBe(2);
  expect(() => simulatePolicies(ledger, policy(1), policy(2), [{ subject: {} }])).toThrow(
    "identity",
  );
});
