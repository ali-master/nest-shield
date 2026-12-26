import { RedisState, readScript, commitScript } from "../distributed/state.js";
export const shieldFunctions = `#!lua name=shield_v1\n${[readScript, commitScript]
  .map((s, i) => `redis.register_function('shield_v1_${i}',function(KEYS,ARGV)\n${s}\nend)`)
  .join("\n")}`;
export function functionState(
  client: { call(name: string, ...args: string[]): Promise<unknown> },
  namespace: string,
) {
  return new RedisState(
    {
      eval(script, n, ...args) {
        if (script !== readScript && script !== commitScript) throw new Error("Unknown script");
        return client.call(
          "FCALL",
          script === readScript ? "shield_v1_0" : "shield_v1_1",
          String(n),
          ...args,
        );
      },
    },
    namespace,
  );
}
