import { Redis, Cluster } from "ioredis";
import type { ClusterOptions, ClusterNode, RedisOptions } from "ioredis";
import { identity } from "./engine/window.js";
export type RedisTopology =
  | { mode: "cluster"; nodes: ClusterNode[]; options?: ClusterOptions }
  | {
      mode: "sentinel";
      name: string;
      sentinels: NonNullable<RedisOptions["sentinels"]>;
      options?: RedisOptions;
    };
export function redisTopology(config: RedisTopology) {
  const safe = { autoResendUnfulfilledCommands: false, maxRetriesPerRequest: 1 };
  if (config.mode === "cluster") {
    if (!config.nodes.length) throw new Error("Missing cluster seeds");
    return new Cluster(config.nodes, {
      ...config.options,
      lazyConnect: true,
      scaleReads: "master",
      redisOptions: { ...config.options?.redisOptions, ...safe },
    });
  }
  if (config.mode !== "sentinel" || !config.sentinels.length)
    throw new Error("Missing sentinel seeds");
  return new Redis({
    ...config.options,
    ...safe,
    role: "master",
    name: identity(config.name),
    sentinels: config.sentinels,
    lazyConnect: true,
  });
}
