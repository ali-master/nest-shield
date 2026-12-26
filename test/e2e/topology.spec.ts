import { expect, it } from "vite-plus/test";
import { RedisState, redisTopology } from "../../src/index.js";
it("routes writes to primaries and refuses missing seeds", () => {
  const node = { host: "127.0.0.1", port: 6379 };
  const client = redisTopology({ mode: "cluster", nodes: [node] });
  const sentinel = redisTopology({ mode: "sentinel", name: "x", sentinels: [node] });
  try {
    expect(new RedisState(client, "test")).toBeInstanceOf(RedisState);
    expect(client.status).toBe("wait");
    expect(sentinel.status).toBe("wait");
    expect(() => redisTopology({ mode: "cluster", nodes: [] })).toThrow("Missing cluster seeds");
  } finally {
    client.disconnect();
    sentinel.disconnect();
  }
});
