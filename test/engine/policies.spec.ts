import {
  parsePolicy,
  refreshPolicy,
  composePolicy,
  QuotaGuard,
  QuotaPolicy,
  policyConflicts,
  simulatePolicies,
  QuotaLedger,
  UsageMeter,
  PolicyBook,
} from "../../src/index.js";
import { vi, expect, it } from "vite-plus/test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { once } from "node:events";
import { ExecutionContextHost } from "@nestjs/core/helpers/execution-context-host.js";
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

it("reports duplicate IDs and reversed scopes before activation", () => {
  const book = new PolicyBook(policy(3));
  const ambiguous: PolicyDocument = {
    rules: [
      { id: "requests", by: ["tenant", "user"], period: "daily", limit: 8 },
      { id: "other", by: ["user", "tenant"], period: "daily", limit: 10 },
      ...policy(3).rules,
    ],
  };
  expect(policyConflicts(ambiguous)).toEqual([
    { kind: "scope", first: 0, second: 1 },
    { kind: "id", first: 0, second: 2 },
  ]);
  expect(() => book.publish(ambiguous)).toThrow("scope");
  expect(() => book.stage(ambiguous, { percent: 5, by: "user", salt: "x" })).toThrow("scope");
  expect(book.version).toBe(1);
  expect(
    policyConflicts({ rules: [ambiguous.rules[0], { ...ambiguous.rules[1], period: "monthly" }] }),
  ).toEqual([]);
});

it("inherits module rules and replaces individual rules by ID on classes and methods", () => {
  const tenant: PolicyDocument = {
    rules: [{ id: "tenant", limit: 5, by: ["tenant"], period: "daily" }],
  };
  @QuotaPolicy(policy(2))
  class Example {
    @QuotaPolicy(policy(1)) run() {}
    normal() {}
  }
  const guard = new QuotaGuard(new QuotaLedger(), () => ({
    subject: { user: "1", tenant: "a" },
    rules: tenant.rules,
  }));
  const invoke = (method: "run" | "normal") =>
    guard.canActivate(new ExecutionContextHost([], Example, Example.prototype[method]));
  expect(invoke("run")).toBe(true);
  expect(() => invoke("run")).toThrow("Quota exhausted");
  expect(invoke("normal")).toBe(true);
  expect(() => invoke("normal")).toThrow("Quota exhausted");
  expect(composePolicy(tenant, policy(2), policy(1)).rules.map((rule) => rule.limit)).toEqual([
    5, 1,
  ]);
  expect(() => composePolicy(tenant, { rules: [{ ...tenant.rules[0], id: "other" }] })).toThrow(
    "scope",
  );
});

it("retains the last good revision on invalid, oversized, stale or failed HTTP updates", async () => {
  const book = new PolicyBook(policy(1));
  const server = createServer((req, res) => {
    if (req.url === "/stale") book.publish(policy(9));
    if (req.url === "/error") res.writeHead(503);
    res.end(
      req.url === "/big" ? " ".repeat(262145) : JSON.stringify(policy(req.url === "/bad" ? 0 : 2)),
    );
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const update = (path: string) =>
    refreshPolicy(book, `http://127.0.0.1:${(server.address() as AddressInfo).port}/${path}`);
  try {
    expect((await update("ok")).version).toBe(2);
    expect((await update("ok")).version).toBe(2);
    await expect(update("bad")).rejects.toThrow("too_small");
    await expect(update("error")).rejects.toThrow("503");
    await expect(update("big")).rejects.toThrow("too large");
    expect(book.current.policy).toEqual(policy(2));
    await expect(update("stale")).rejects.toThrow("Stale");
    expect(book.current.policy).toEqual(policy(9));
    await expect(refreshPolicy(book, "http://example.org")).rejects.toThrow("HTTPS");
  } finally {
    server.close();
  }
});

it("expires overrides at the exact boundary, resumes canaries and clears on publish", () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
  try {
    const book = new PolicyBook(policy(10));
    book.stage(policy(2), { percent: 100, by: "user", salt: "x" });
    const subject = { user: "a" };
    expect(book.override(policy(1), 100)).toBe(1100);
    expect(() => book.override(policy(4), 0)).toThrow("ttl");
    clock.mockReturnValue(1099);
    expect(book.resolve(subject)).toMatchObject({
      source: "override",
      expiresAt: 1100,
      policy: policy(1),
    });
    clock.mockReturnValue(1100);
    expect(book.resolve(subject).source).toBe("canary");
    expect(book.history()).toHaveLength(1);
    book.override(policy(3), 100);
    book.clearOverride();
    expect(book.resolve(subject).source).toBe("canary");
    book.override(policy(3), 100);
    book.publish(policy(4));
    expect(book.resolve(subject).source).toBe("current");
  } finally {
    clock.mockRestore();
  }
});

it("normalizes JSON, YAML and the quota DSL through one validator", () => {
  const json = JSON.stringify(policy(2));
  expect(parsePolicy(json, "json")).toEqual(policy(2));
  expect(
    parsePolicy("rules:\n  - {id: requests, by: [user], limit: 2, period: 60000}", "yaml"),
  ).toEqual(policy(2));
  expect(parsePolicy("# rules\nlimit requests by user to 2 per 60000ms", "dsl")).toEqual(policy(2));
  expect(parsePolicy("limit x by team,user to 1 per monthly", "dsl").rules[0].by).toEqual([
    "team",
    "user",
  ]);
  expect(() => parsePolicy("rules: []\nrules: []", "yaml")).toThrow("YAML");
  expect(() => parsePolicy("limit x by user to 2 per daily\nalert()", "dsl")).toThrow("line 2");
  expect(() => parsePolicy(json.replace("user", "bad"), "json")).toThrow("Invalid");
  expect(() => parsePolicy(" ".repeat(262145), "json")).toThrow("size");
  expect(() => parsePolicy('{"rules":[],"hidden":true}', "json")).toThrow("hidden");
});
