import { expect, it, vi } from "vite-plus/test";
import { TokenBudget } from "../../src/index.js";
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
