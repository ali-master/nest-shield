import {
  UsageWebhook,
  hierarchicalQuotas,
  QuotaLedger,
  QuotaGuard,
  subscriptionQuotas,
  UsageMeter,
  spendCredits,
} from "../../src/index.js";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { once } from "node:events";
import { vi, expect, it } from "vite-plus/test";
import type { QuotaRule } from "../../src/index.js";
import { ExecutionContextHost } from "@nestjs/core/helpers/execution-context-host.js";

const subject = { user: "a", tenant: "b", ip: "local", apiKey: "public-id" };
const rules: QuotaRule[] = (["user", "tenant", "ip", "apiKey"] as const).map((dim) => ({
  by: [dim],
  id: dim,
  limit: dim === "apiKey" ? 1 : 2,
  period: 60000,
}));
it("checks independent keys together without partial charges", () => {
  const ledger = new QuotaLedger();
  const rows = ledger.consume(subject, rules);
  rows[0].used = 99;
  expect(() => ledger.consume(subject, rules)).toThrow("apiKey");
  expect(ledger.consume({ ...subject, apiKey: "other" }, rules).map((r) => r.used)).toEqual([
    2, 2, 2, 1,
  ]);
  expect(() => ledger.consume({ ...subject, user: "", apiKey: "third" }, rules)).toThrow(
    "identity",
  );
  expect(() => ledger.consume(subject, [rules[0], rules[0]])).toThrow("distinct");
  expect(() => new QuotaLedger(3).consume(subject, rules)).toThrow("capacity");
});
it("maps quota denial to HTTP 429", () => {
  const guard = new QuotaGuard(new QuotaLedger(), () => ({ subject, rules }));
  expect(guard.canActivate(new ExecutionContextHost([], QuotaGuard, () => true))).toBe(true);
  expect(() => guard.canActivate(new ExecutionContextHost([], QuotaGuard, () => true))).toThrow(
    expect.objectContaining({ status: 429, retryAfter: 60 }),
  );
});
it("shares parent budgets without collisions between equal local names", () => {
  const ledger = new QuotaLedger();
  const tree = hierarchicalQuotas("reports", 60000, { organization: 3, team: 2, user: 1 });
  const member = { organization: "one", team: "t", user: "a" };
  ledger.consume(member, tree);
  expect(() => ledger.consume(member, tree)).toThrow("user");
  ledger.consume({ ...member, user: "b" }, tree);
  expect(() => ledger.consume({ ...member, user: "c" }, tree)).toThrow("team");
  ledger.consume({ ...member, team: "other" }, tree);
  expect(() => ledger.consume({ ...member, team: "new" }, tree)).toThrow("organization");
  expect(ledger.consume({ ...member, organization: "two" }, tree).map((r) => r.used)).toEqual([
    1, 1, 1,
  ]);
});
it("denies unknown subscriptions and carries counter usage between plans", () => {
  const ledger = new QuotaLedger();
  const plans = { free: [rules[3]], pro: [{ ...rules[3], limit: 4 }] };
  ledger.consume(subject, subscriptionQuotas(plans, "free"));
  expect(ledger.consume(subject, subscriptionQuotas(plans, "pro"))[0].used).toBe(2);
  expect(() => ledger.consume(subject, subscriptionQuotas(plans, "free"))).toThrow("apiKey");
  expect(() => subscriptionQuotas(plans, "constructor")).toThrow("unknown subscription");
  expect(() => subscriptionQuotas({ trial: [] }, "trial")).toThrow("unknown subscription");
});
it("meters successful admissions once, with bounded attributable snapshots", () => {
  const meter = new UsageMeter(2);
  const ledger = new QuotaLedger(100, meter);
  const identified = { ...subject, token: "never-retain" };
  ledger.consume(identified, rules);
  expect(() => ledger.consume(identified, rules)).toThrow("apiKey");
  expect(meter.snapshot()).toHaveLength(1);
  ledger.consume({ ...identified, user: "another" }, [rules[0]], 2);
  ledger.consume({ ...identified, user: "third" }, [rules[0]]);
  const copy = meter.snapshot({ user: "another" });
  expect(copy[0].units).toBe(2);
  copy[0].units = 99;
  expect(meter.snapshot().map((r) => r.units)).toEqual([2, 1]);
  expect(JSON.stringify(meter.snapshot())).not.toContain("never-retain");
  expect(meter.snapshot({ tenant: "other" })).toEqual([]);
});
it("deducts operation prices without overdrafts, overflow or free unknown actions", () => {
  const meter = new UsageMeter();
  const ledger = new QuotaLedger(10, meter);
  const pay = (operation: string, count = 1) =>
    spendCredits(
      ledger,
      subject,
      [{ ...rules[0], limit: 10 }],
      { write: 4, read: 1, invalid: -2 },
      operation,
      count,
    );
  expect(pay("write", 2)[0].remaining).toBe(2);
  expect(() => pay("write")).toThrow("user");
  expect(() => pay("constructor")).toThrow("unknown operation");
  expect(() => pay("invalid")).toThrow("price");
  expect(() => pay("write", Number.MAX_SAFE_INTEGER)).toThrow("units");
  expect(pay("read", 2)[0].remaining).toBe(0);
  expect(meter.snapshot().map((r) => r.subject.operation)).toEqual(["write", "read"]);
});

it.each([
  ["daily", "2028-02-28", "2028-02-29"],
  ["weekly", "2026-12-27", "2026-12-28"],
  ["monthly", "2026-12-31", "2027-01-01"],
  ["monthly", "2028-02-28", "2028-03-01"],
] as const)("resets %s after %s at the UTC boundary", (period, start, end) => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(Date.parse(start) + 7200000);
  try {
    const ledger = new QuotaLedger();
    const consume = () => ledger.consume(subject, [{ ...rules[3], period }])[0];
    expect(consume().resetAt).toBe(Date.parse(end));
    clock.mockReturnValue(Date.parse(end) - 1);
    expect(consume).toThrow("apiKey");
    clock.mockReturnValue(Date.parse(end));
    expect(consume().used).toBe(1);
  } finally {
    clock.mockRestore();
  }
});

it("carries unused base units once, capped and retained during capacity pressure", () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
  try {
    const ledger = new QuotaLedger(1);
    const rule = { ...rules[0], period: 100, limit: 10, rollover: 4 };
    const charge = (units: number) => ledger.consume(subject, [rule], units)[0];
    expect(charge(3).limit).toBe(10);
    clock.mockReturnValue(1110);
    expect(() => ledger.consume({ ...subject, user: "unrelated" }, [rule])).toThrow("capacity");
    expect(charge(9)).toMatchObject({ limit: 14, carried: 4, resetAt: 1200 });
    expect(charge(1).carried).toBe(4);
    clock.mockReturnValue(1200);
    expect(charge(8).carried).toBe(0);
    clock.mockReturnValue(1500);
    expect(charge(10).carried).toBe(0);
  } finally {
    clock.mockRestore();
  }
});

it("meters only newly incurred excess and enforces the hard stop atomically", () => {
  const ledger = new QuotaLedger();
  const price = { read: 1 };
  const extra: QuotaRule = { ...rules[0], overage: { mode: "allow", maxUnits: 3 } };
  const pay = (n: number) => spendCredits(ledger, subject, [extra], price, "read", n)[0];
  expect(pay(3)).toMatchObject({ overage: 1, chargedOverage: 1, remaining: 0 });
  expect(() => pay(3)).toThrow("user");
  expect(pay(2)).toMatchObject({ overage: 3, chargedOverage: 2, used: 5 });
  expect(() => pay(1)).toThrow("user");
  expect(() =>
    new QuotaLedger().consume(subject, [{ ...extra, overage: { mode: "deny" } }], 3),
  ).toThrow("user");
});

it("posts each threshold crossing once and isolates failed deliveries", async () => {
  const events: string[] = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      events.push(body);
      res.writeHead(events.length === 1 ? 204 : 500);
      res.end();
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const hook = new UsageWebhook(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/usage`,
      { user: [2, 2, 4] },
    );
    const ledger = new QuotaLedger(10, new UsageMeter(10, hook));
    const charge = (units: number) => ledger.consume(subject, [{ ...rules[0], limit: 6 }], units);
    charge(1);
    charge(3);
    charge(1);
    expect(() => charge(2)).toThrow("user");
    await hook.flush();
    expect(events.map((e) => JSON.parse(e).threshold).sort((a, b) => a - b)).toEqual([2, 4]);
    expect(events.join("")).not.toContain("public-id");
    expect(hook.failures).toBe(1);
    expect(() => new UsageWebhook("http://example.org", {})).toThrow("HTTPS");
  } finally {
    server.close();
  }
});
