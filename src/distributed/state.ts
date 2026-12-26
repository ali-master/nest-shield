import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { identity } from "../engine/window.js";

export interface ScriptClient {
  eval(script: string, count: number, ...args: string[]): Promise<unknown>;
}
export class StorageUnavailable extends Error {}
type Write = { value: unknown; until?: number } | null;
export const readScript = `
local t=redis.call('TIME')
local data=redis.call('MGET',unpack(KEYS))
return {t[1]*1000+math.floor(t[2]/1000),data}`;
export const commitScript = `
local n=#KEYS
local t=redis.call('TIME')
local now=t[1]*1000+math.floor(t[2]/1000)
for i,k in ipairs(KEYS) do
 if (redis.call('GET',k) or '') ~= ARGV[i] then return 0 end
 local untilMs=tonumber(ARGV[2*n+i])
 if untilMs and untilMs<=now then return 0 end
end
for i,k in ipairs(KEYS) do
 local value=ARGV[n+i]
 local expiry=ARGV[2*n+i]
 if value=='' then redis.call('DEL',k)
 elseif expiry=='' then redis.call('SET',k,value)
 else redis.call('SET',k,value,'PXAT',expiry) end
end
return 1`;

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export class RedisState {
  private readonly prefix: string;
  constructor(
    private readonly client: ScriptClient,
    namespace: string,
  ) {
    this.prefix = `shield:{${digest(identity(namespace))}}:`;
  }
  private async eval(script: string, keys: string[], args: string[] = []) {
    try {
      return await this.client.eval(script, keys.length, ...keys, ...args);
    } catch (cause) {
      throw new StorageUnavailable("Redis operation failed", { cause });
    }
  }
  /** The callback may run repeatedly after contention. Keep all side effects outside it. */
  async update<T>(
    kind: string,
    ids: string[],
    compute: (values: unknown[], now: number) => { result: T; writes?: Write[] },
  ): Promise<T> {
    if (!ids.length || ids.length > 512 || new Set(ids).size !== ids.length)
      throw new RangeError("Invalid transaction keys");
    const keys = ids.map((id) => this.prefix + digest(JSON.stringify([kind, id])));
    for (let attempt = 0; attempt < 128; attempt++) {
      const [now, raw] = (await this.eval(readScript, keys)) as [number, (string | null)[]];
      const { result, writes } = compute(
        raw.map((v) => (v === null ? undefined : JSON.parse(v))),
        now,
      );
      if (!writes) return result;
      if (
        writes.length !== keys.length ||
        writes.some((w) => w?.until !== undefined && !Number.isSafeInteger(w.until))
      )
        throw new RangeError("Invalid state update");
      const ok = await this.eval(commitScript, keys, [
        ...raw.map((v) => v ?? ""),
        ...writes.map((w) => (w === null ? "" : JSON.stringify(w.value))),
        ...writes.map((w) => String(w?.until ?? "")),
      ]);
      if (ok === 1) return result;
      await wait(1 + Math.random() * Math.min(25, attempt));
    }
    throw new StorageUnavailable("Redis contention limit exceeded");
  }
}
