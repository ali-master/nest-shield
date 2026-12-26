import { randomUUID } from "node:crypto";
import type { RedisState } from "../distributed/state.js";
import { identity, positive, BudgetExceeded } from "./window.js";
interface Circuit {
  failures: number;
  generation: string;
  until: number;
  open: boolean;
}
export class DistributedCircuitBreaker {
  constructor(
    private readonly state: RedisState,
    private readonly threshold: number,
    private readonly cooldownMs: number,
    private readonly probeMs = cooldownMs,
  ) {
    positive(threshold, "threshold");
    positive(cooldownMs, "cooldownMs");
    positive(probeMs, "probeMs");
  }
  async run<T>(dependency: string, work: () => Promise<T>) {
    const keys = [identity(dependency)];
    const generation = await this.state.update("breaker", keys, ([value], now) => {
      const row = value as Circuit | undefined;
      if (row?.open && row.until > now) throw new BudgetExceeded("circuit open", row.until - now);
      if (row && !row.open) return { result: row.generation };
      const next = {
        failures: 0,
        generation: randomUUID(),
        until: row ? positive(now + this.probeMs, "deadline") : 0,
        open: !!row,
      };
      return { result: next.generation, writes: [{ value: next }] };
    });
    let ok = false;
    try {
      const result = await work();
      ok = true;
      return result;
    } finally {
      await this.state.update("breaker", keys, ([value], now) => {
        const row = value as Circuit;
        if (row?.generation !== generation) return { result: null };
        row.failures = ok ? 0 : row.failures + 1;
        if (row.open || row.failures >= this.threshold) {
          row.open = !ok;
          row.until = ok ? 0 : positive(now + this.cooldownMs, "deadline");
          row.generation = randomUUID();
        }
        return { result: null, writes: [{ value: row }] };
      });
    }
  }
}
