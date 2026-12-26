import {
  AgentBudget,
  providerFailover,
  BudgetExceeded,
  limitTokenStream,
  ModelPolicies,
  CostBudget,
  TokenBudget,
} from "../../src/index.js";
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

it("selects explicit model policies and rolls back earlier holds on denial", () => {
  const token = new TokenBudget({ limit: 20, windowMs: 60000 });
  const spend = new CostBudget({ perUser: 10, perTenant: 10, windowMs: 60000 });
  const models = new ModelPolicies({
    standard: [token, spend.priced({ input: 1, output: 2 })],
    premium: [token, spend.priced({ input: 1, output: 3 })],
  });
  expect(() => models.forModel("constructor")).toThrow("unapproved");
  expect(() => models.forModel("premium").reserve(account, tokens)).toThrow("spend");
  expect(token.usage(account)).toEqual({ input: 0, output: 0 });
  models.forModel("standard").reserve(account, tokens)({ input: 2, output: 1 });
  expect(spend.usage(account).user).toBe(4);
  expect(token.usage(account).output).toBe(1);
});

it("cancels the source at the boundary, settles produced tokens and never forwards excess chunks", async () => {
  const budget = new TokenBudget({ limit: 50, windowMs: 1000 });
  const closed: boolean[] = [];
  async function* open(signal: AbortSignal) {
    try {
      yield 2;
      yield 2;
      yield 10;
    } finally {
      closed.push(signal.aborted);
    }
  }
  const read = async (output: number) => {
    const received: number[] = [];
    for await (const n of limitTokenStream(budget, account, { input: 2, output }, open, (n) => n))
      received.push(n);
    return received;
  };
  expect(await read(4)).toEqual([2, 2]);
  await expect(read(3)).rejects.toThrow("stream output");
  for await (const n of limitTokenStream(budget, account, tokens, open, (n) => n)) {
    expect(n).toBe(2);
    break;
  }
  expect(budget.usage(account)).toEqual({ input: 6, output: 10 });
  expect(closed).toEqual([true, true, true]);
});

it("tries approved providers in order only on classified transient failures", async () => {
  const backup = vi.fn<() => Promise<string>>().mockResolvedValue("ok");
  const control = new AbortController();
  const providers = {
    primary: async () => {
      throw new Error("busy");
    },
    backup,
    denied: async () => {
      throw new BudgetExceeded("spend");
    },
    cancel: async () => {
      control.abort();
      throw new Error("busy");
    },
  };
  await expect(
    providerFailover(
      providers,
      ["primary", "backup"],
      (e) => e instanceof Error && e.message === "busy",
    ),
  ).resolves.toBe("ok");
  await expect(providerFailover(providers, ["primary", "backup"], () => false)).rejects.toThrow(
    "busy",
  );
  await expect(providerFailover(providers, ["backup", "other"], () => true)).rejects.toThrow(
    "Unknown",
  );
  await expect(providerFailover(providers, ["denied", "backup"], () => true)).rejects.toThrow(
    "spend",
  );
  await expect(
    providerFailover(providers, ["cancel", "backup"], () => true, control.signal),
  ).rejects.toThrow("abort");
  expect(backup).toHaveBeenCalledTimes(1);
});

it("counts concurrent tool attempts, including failures, separately from steps", async () => {
  const budget = new AgentBudget({ maxTools: 1, maxSteps: 1, durationMs: 1000 });
  const first = budget.tool(async () => {
    throw new Error("failed");
  });
  await expect(budget.tool(async () => 2)).rejects.toThrow("tools");
  await expect(first).rejects.toThrow("failed");
  await expect(budget.step(async () => 3)).resolves.toBe(3);
  await expect(budget.step(async () => 4)).rejects.toThrow("steps");
});
it("bounds a stalled step and propagates external cancellation", async () => {
  const budget = new AgentBudget({ maxTools: 1, maxSteps: 1, durationMs: 30 });
  await expect(budget.step(() => new Promise(() => {}))).rejects.toThrow(/timeout|duration/i);
  const ctrl = new AbortController();
  const cancelled = new AgentBudget({ maxTools: 1, maxSteps: 1, durationMs: 1000 }, ctrl.signal);
  ctrl.abort(new Error("stop"));
  await expect(cancelled.tool(async () => 2)).rejects.toThrow("stop");
});
