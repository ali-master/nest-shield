import { expect, it } from "vite-plus/test";
import { partitionedRun, DistributedCircuitBreaker } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover breaker partition behavior", async () => {
  const [state, peer] = redisPair();
  const b = new DistributedCircuitBreaker(state, 1, 60000),
    a = { operation: "read", tenant: "a" };
  await expect(
    partitionedRun(b, a, async () => {
      throw new Error("bad");
    }),
  ).rejects.toThrow("bad");
  await expect(partitionedRun(b, a, async () => 1)).rejects.toThrow();
  expect(
    await partitionedRun(
      new DistributedCircuitBreaker(peer, 1, 60000),
      { ...a, tenant: "b" },
      async () => 1,
    ),
  ).toBe(1);
});
