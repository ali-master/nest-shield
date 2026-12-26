import { CostBudget, TokenBudget } from "../../src/index.js";
import { expect, it, vi } from "vite-plus/test";
const account = { tenant: "acme", user: "alice" };
const tokens = { input: 2, output: 4 };
it("prevents overlapping reservations, reconciles actuals once and expires windows", () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
  try {
    const budget = new TokenBudget({ limit: 10, windowMs: 1000 });
    const settle = budget.reserve(account, tokens);
    expect(() => budget.reserve(account, tokens)).toThrow("tokens");
    expect(() => settle({ input: 0, output: -1 })).toThrow("Invalid");
    settle({ input: 1, output: 2 });
    expect(() => settle(tokens)).toThrow("settled");
    const late = budget.reserve(account, tokens);
    expect(budget.usage(account)).toEqual({ input: 3, output: 6 });
    expect(budget.usage({ ...account, tenant: "other" })).toEqual({ input: 0, output: 0 });
    clock.mockReturnValue(2000);
    budget.reserve(account, tokens);
    late({ input: 0, output: 0 });
    expect(budget.usage(account)).toEqual(tokens);
  } finally {
    clock.mockRestore();
  }
});
it("counts actual overruns against future calls", () => {
  const budget = new TokenBudget({ limit: 10, windowMs: 1000 });
  budget.reserve(account, tokens)({ input: 10, output: 10 });
  expect(() => budget.reserve(account, tokens)).toThrow("tokens");
});

it("shares integer spend across model prices and enforces both caps before charging", () => {
  const money = new CostBudget({ perUser: 12, perTenant: 15, windowMs: 60000 });
  const standard = money.priced({ input: 1, output: 2 });
  const premium = money.priced({ input: 2, output: 3 });
  const settle = standard.reserve(account, tokens);
  expect(() => premium.reserve(account, { input: 0, output: 1 })).toThrow("user spend");
  const other = { ...account, user: "bob" };
  expect(() => standard.reserve(other, tokens)).toThrow("tenant spend");
  expect(money.usage(other)).toEqual({ user: 0, tenant: 10 });
  settle({ input: 1, output: 1 });
  premium.reserve(other, { input: 0, output: 4 });
  expect(money.usage(account)).toEqual({ user: 3, tenant: 15 });
  expect(() => money.priced({ input: 0.1, output: 1 })).toThrow("Invalid");
});
