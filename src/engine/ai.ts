import { BudgetExceeded, identity, positive } from "./window.js";
import type { WindowLimit } from "./window.js";

export interface AIAccount {
  tenant: string;
  user: string;
}
export interface TokenUsage {
  input: number;
  output: number;
}
export type SettleUsage = (actual: TokenUsage) => void;
export interface AIBudget {
  reserve(account: AIAccount, estimate: TokenUsage): SettleUsage;
}

function count(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError("Invalid token usage");
  return n;
}
function total(usage: TokenUsage) {
  return count(count(usage.input) + count(usage.output));
}
function userKey(account: AIAccount) {
  return JSON.stringify([identity(account.tenant), identity(account.user)]);
}

class Windows<T> {
  private readonly rows = new Map<string, { value: T; end: number }>();
  constructor(
    private readonly ms: number,
    private readonly capacity = 10000,
  ) {
    positive(ms, "windowMs");
    positive(capacity, "maxKeys");
  }
  get(key: string, create: () => T) {
    const now = Date.now();
    for (const [id, row] of this.rows) {
      if (row.end > now) break;
      this.rows.delete(id);
    }
    let row = this.rows.get(key);
    if (!row) {
      if (this.rows.size >= this.capacity) throw new BudgetExceeded("capacity");
      row = { value: create(), end: positive(now + this.ms, "resetAt") };
      this.rows.set(key, row);
    }
    return row.value;
  }
  peek(key: string) {
    const row = this.rows.get(key);
    return row && row.end > Date.now() ? row.value : undefined;
  }
}

export class TokenBudget implements AIBudget {
  private readonly rows: Windows<TokenUsage>;
  private readonly limit: number;
  constructor(options: WindowLimit) {
    this.limit = positive(options.limit, "limit");
    this.rows = new Windows(options.windowMs, options.maxKeys);
  }
  usage(account: AIAccount) {
    return { ...(this.rows.peek(userKey(account)) ?? { input: 0, output: 0 }) };
  }
  reserve(account: AIAccount, estimate: TokenUsage) {
    const amount = positive(total(estimate), "estimated tokens");
    const row = this.rows.get(userKey(account), () => ({ input: 0, output: 0 }));
    if (amount > this.limit - total(row)) throw new BudgetExceeded("tokens");
    const { input, output } = estimate;
    row.input += input;
    row.output += output;
    let settled = false;
    return (actual: TokenUsage) => {
      if (settled) throw new Error("Usage already settled");
      total(actual);
      row.input += actual.input - input;
      row.output += actual.output - output;
      settled = true;
    };
  }
}

export interface ModelPrices {
  input: number;
  output: number;
}

export class CostBudget {
  private readonly users: Windows<{ spent: number }>;
  private readonly tenants: Windows<{ spent: number }>;
  private readonly userLimit: number;
  private readonly tenantLimit: number;
  constructor(options: { perUser: number; perTenant: number; windowMs: number; maxKeys?: number }) {
    this.userLimit = positive(options.perUser, "perUser");
    this.tenantLimit = positive(options.perTenant, "perTenant");
    this.users = new Windows(options.windowMs, options.maxKeys);
    this.tenants = new Windows(options.windowMs, options.maxKeys);
  }
  usage(account: AIAccount) {
    return {
      user: this.users.peek(userKey(account))?.spent ?? 0,
      tenant: this.tenants.peek(account.tenant)?.spent ?? 0,
    };
  }
  priced(prices: ModelPrices): AIBudget {
    const input = count(prices.input);
    const output = count(prices.output);
    positive(input + output, "prices");
    const cost = (usage: TokenUsage) => {
      total(usage);
      return count(input * usage.input + output * usage.output);
    };
    return {
      reserve: (account, estimate) => {
        const held = cost(estimate);
        const user = this.users.get(userKey(account), () => ({ spent: 0 }));
        const tenant = this.tenants.get(account.tenant, () => ({ spent: 0 }));
        if (held > this.userLimit - user.spent) throw new BudgetExceeded("user spend");
        if (held > this.tenantLimit - tenant.spent) throw new BudgetExceeded("tenant spend");
        user.spent += held;
        tenant.spent += held;
        let settled = false;
        return (actual) => {
          if (settled) throw new Error("Usage already settled");
          const delta = cost(actual) - held;
          user.spent += delta;
          tenant.spent += delta;
          settled = true;
        };
      },
    };
  }
}

export class ModelPolicies {
  private readonly approved = new Map<string, readonly AIBudget[]>();
  constructor(models: Record<string, readonly AIBudget[]>) {
    for (const [id, budgets] of Object.entries(models)) {
      if (!budgets.length || new Set(budgets).size !== budgets.length)
        throw new TypeError("Expected distinct model budgets");
      this.approved.set(identity(id), [...budgets]);
    }
  }
  forModel(id: string): AIBudget {
    const budgets = this.approved.get(identity(id));
    if (!budgets) throw new BudgetExceeded("unapproved model");
    return {
      reserve(account, estimate) {
        const reservations: SettleUsage[] = [];
        try {
          for (const budget of budgets) reservations.push(budget.reserve(account, estimate));
        } catch (error) {
          for (const cancel of reservations) cancel({ input: 0, output: 0 });
          throw error;
        }
        return (actual) => {
          total(actual);
          for (const settle of reservations) settle(actual);
        };
      },
    };
  }
}

export async function* limitTokenStream<T>(
  budget: AIBudget,
  account: AIAccount,
  estimate: TokenUsage,
  open: (signal: AbortSignal) => AsyncIterable<T>,
  tokensIn: (chunk: T) => number,
  signal?: AbortSignal,
): AsyncGenerator<T> {
  signal?.throwIfAborted();
  const { input, output } = estimate;
  positive(output, "output");
  const settle = budget.reserve(account, estimate);
  const controller = new AbortController();
  const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
  let used = 0;
  let iterator: AsyncIterator<T> | undefined;
  try {
    iterator = open(combined)[Symbol.asyncIterator]();
    while (used < output) {
      combined.throwIfAborted();
      const item = await iterator.next();
      if (item.done) {
        iterator = undefined;
        break;
      }
      const chunk = item.value;
      combined.throwIfAborted();
      used = count(used + count(tokensIn(chunk)));
      if (used >= output) controller.abort(new BudgetExceeded("stream output"));
      if (used > output) throw controller.signal.reason;
      yield chunk;
    }
  } finally {
    controller.abort();
    settle({ input, output: used });
    await iterator?.return?.();
  }
}

export async function providerFailover<T>(
  providers: Readonly<Record<string, (signal?: AbortSignal) => Promise<T>>>,
  approved: readonly string[],
  retryIf: (error: unknown, provider: string) => boolean,
  signal?: AbortSignal,
): Promise<T> {
  const route = [...approved];
  if (!route.length || new Set(route).size !== route.length)
    throw new TypeError("Invalid provider route");
  const calls = route.map((id) => {
    if (!Object.hasOwn(providers, identity(id)) || typeof providers[id] !== "function")
      throw new TypeError("Unknown provider");
    return providers[id];
  });
  for (const [index, call] of calls.entries()) {
    signal?.throwIfAborted();
    try {
      return await call(signal);
    } catch (error) {
      signal?.throwIfAborted();
      if (
        index === calls.length - 1 ||
        error instanceof BudgetExceeded ||
        (error instanceof Error && error.name === "AbortError") ||
        retryIf(error, route[index]) !== true
      )
        throw error;
    }
  }
  throw new TypeError("Missing provider");
}

export class AgentBudget {
  readonly signal: AbortSignal;
  private readonly deadline: number;
  private readonly remaining: { steps: number; tools: number };
  constructor(
    options: { maxSteps: number; maxTools: number; durationMs: number },
    signal?: AbortSignal,
  ) {
    this.remaining = {
      steps: positive(options.maxSteps, "maxSteps"),
      tools: positive(options.maxTools, "maxTools"),
    };
    const duration = positive(options.durationMs, "durationMs");
    if (duration > 2147483647) throw new RangeError("Invalid duration");
    this.deadline = performance.now() + duration;
    const timeout = AbortSignal.timeout(duration);
    this.signal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  }

  step<T>(run: (signal: AbortSignal) => Promise<T>) {
    return this.invoke("steps", run);
  }
  tool<T>(run: (signal: AbortSignal) => Promise<T>) {
    return this.invoke("tools", run);
  }

  private async invoke<T>(
    kind: "steps" | "tools",
    run: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    this.signal.throwIfAborted();
    if (performance.now() >= this.deadline) throw new BudgetExceeded("duration");
    if (!this.remaining[kind]) throw new BudgetExceeded(kind);
    this.remaining[kind]--;
    let abort!: () => void;
    const cancelled = new Promise<never>((_, reject) => {
      abort = () => reject(this.signal.reason);
      this.signal.addEventListener("abort", abort, { once: true });
    });
    try {
      const result = await Promise.race([
        cancelled,
        Promise.resolve().then(() => {
          this.signal.throwIfAborted();
          return run(this.signal);
        }),
      ]);
      this.signal.throwIfAborted();
      if (performance.now() >= this.deadline) throw new BudgetExceeded("duration");
      return result;
    } finally {
      this.signal.removeEventListener("abort", abort);
    }
  }
}
