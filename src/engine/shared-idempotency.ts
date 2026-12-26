import type { RedisState } from "../distributed/state.js";
import { BudgetExceeded, identity, positive } from "./window.js";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
interface Entry {
  fingerprint: string;
  token?: string;
  result?: unknown;
}
export class DistributedIdempotency<T> {
  constructor(
    private readonly state: Pick<RedisState, "update">,
    private readonly retentionMs: number,
    private readonly lockMs = 30000,
  ) {
    positive(retentionMs, "retentionMs");
    positive(lockMs, "lockMs");
  }
  async execute(
    scope: string,
    key: string,
    fingerprint: string,
    work: (heartbeat: () => Promise<void>) => Promise<T>,
  ): Promise<T> {
    const ids = [JSON.stringify([identity(scope), identity(key)])];
    identity(fingerprint);
    const token = randomUUID();
    const current = await this.state.update<Entry | undefined>("operation", ids, ([item], now) => {
      const row = item as Entry | undefined;
      if (row) {
        if (row.fingerprint !== fingerprint) throw new Error("Idempotency key conflict");
        if (row.token) throw new BudgetExceeded("operation in progress");
        return { result: row };
      }
      return {
        result: undefined,
        writes: [{ value: { fingerprint, token }, until: now + this.lockMs }],
      };
    });
    if (current) return current.result as T;
    const result = await work(() =>
      this.state.update("operation", ids, ([item], now) => {
        if ((item as Entry | undefined)?.token !== token) throw new Error("Operation lease lost");
        return { result: undefined, writes: [{ value: item, until: now + this.lockMs }] };
      }),
    );
    if (!isDeepStrictEqual(result, JSON.parse(JSON.stringify(result))))
      throw new TypeError("Expected a JSON result");
    return this.state.update("operation", ids, ([item], now) => {
      if ((item as Entry | undefined)?.token !== token) throw new Error("Operation lease lost");
      return {
        result,
        writes: [{ value: { fingerprint, result }, until: now + this.retentionMs }],
      };
    });
  }
}
