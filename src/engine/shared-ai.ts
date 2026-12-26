import type { RedisState } from "../distributed/state.js";
import { identity, positive, BudgetExceeded } from "./window.js";
import { randomUUID } from "node:crypto";
export interface AICharge {
  tokens: number;
  cost: number;
}
function check(charge: AICharge) {
  for (const n of [charge.tokens, charge.cost])
    if (!Number.isSafeInteger(n) || n < 0) throw new RangeError("Invalid AI charge");
  return { tokens: charge.tokens, cost: charge.cost };
}
export class DistributedAIBudget {
  private readonly ceiling: AICharge;
  constructor(
    private readonly state: RedisState,
    ceiling: AICharge,
    private readonly windowMs: number,
  ) {
    this.ceiling = check(ceiling);
    positive(windowMs, "windowMs");
  }
  async reserve(account: string, estimate: AICharge) {
    const key = identity(account);
    const id = randomUUID();
    const amount = check(estimate);
    if (!amount.tokens && !amount.cost) throw new RangeError("Empty estimate");
    const keys = [key, JSON.stringify([key, id])];
    await this.state.update("ai", keys, ([item], now) => {
      const current = (item as (AICharge & { end: number }) | undefined) ?? {
        tokens: 0,
        cost: 0,
        end: now + this.windowMs,
      };
      const total = check({
        tokens: current.tokens + amount.tokens,
        cost: current.cost + amount.cost,
      });
      if (total.tokens > this.ceiling.tokens || total.cost > this.ceiling.cost)
        throw new BudgetExceeded("ai budget", current.end - now);
      const until = current.end;
      return {
        result: null,
        writes: [
          { value: { ...total, end: until }, until },
          { value: amount, until },
        ],
      };
    });
    return { id, settle: (actual: AICharge) => this.settle(key, id, actual) };
  }
  settle(account: string, id: string, actual: AICharge) {
    const charge = check(actual);
    return this.state.update(
      "ai",
      [identity(account), JSON.stringify([account, identity(id)])],
      ([value, hold]) => {
        if (!hold || !value) return { result: false };
        const row = value as AICharge & { end: number };
        const prior = hold as AICharge;
        const total = check({
          tokens: row.tokens - prior.tokens + charge.tokens,
          cost: row.cost - prior.cost + charge.cost,
        });
        return {
          result: true,
          writes: [{ value: { ...total, end: row.end }, until: row.end }, null],
        };
      },
    );
  }
}
