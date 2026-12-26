import { expect, it } from "vite-plus/test";
import { watchPolicy, PolicyChannel, PolicyRepository } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover policy watch behavior", async () => {
  const [state, peer] = redisPair();
  const repo = new PolicyRepository(state, "a"),
    c = new PolicyChannel(repo);
  let n = 0,
    send = () => {};
  const stop = await watchPolicy(
    new PolicyChannel(new PolicyRepository(peer, "a")),
    async (f) => {
      send = f;
      return () => {};
    },
    (r) => {
      n = r.version;
    },
    (e) => {
      throw e;
    },
    50,
  );
  try {
    await repo.save(1, { rules: [{ id: "a", limit: 1, period: 1000, by: ["user"] }] }, "alice");
    await c.publish(1, 0);
    send();
    await new Promise((r) => setTimeout(r, 150));
    expect(n).toBe(1);
  } finally {
    stop();
  }
});
