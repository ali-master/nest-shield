import {
  hierarchicalQuotas,
  QuotaLedger,
  QuotaGuard,
  subscriptionQuotas,
  UsageMeter,
} from "../../src/index.js";
import { expect, it } from "vite-plus/test";
import type { QuotaRule } from "../../src/index.js";
import type { ExecutionContext } from "@nestjs/common";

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
  expect(guard.canActivate({} as ExecutionContext)).toBe(true);
  expect(() => guard.canActivate({} as ExecutionContext)).toThrow(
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
