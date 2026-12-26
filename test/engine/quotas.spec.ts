import { expect, it } from "vite-plus/test";
import { QuotaLedger, QuotaGuard } from "../../src/index.js";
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
