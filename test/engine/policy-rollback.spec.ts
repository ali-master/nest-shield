import { expect, it } from "vite-plus/test";
import { PolicyRepository, rollbackUnhealthy, PolicyChannel } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("ignore stale and undersized observation windows", async () => {
  const [x, y] = redisPair();
  const repo = new PolicyRepository(x, "orders");
  const peer = new PolicyRepository(y, "orders");
  const doc = { rules: [{ id: "cart", by: ["user"], period: 1000, limit: 10 }] };
  await repo.save(1, doc, "editor");
  const c = new PolicyChannel(peer);
  await repo.save(2, doc, "e");
  await c.publish(1, 0);
  await c.publish(2, 1);
  const run = (n: number) => rollbackUnhealthy(c, 2, { errors: n, requests: n }, 0.5, 10);
  expect(await run(1)).toBe(false);
  expect(await run(10)).toBe(true);
  expect((await c.current()).version).toBe(1);
  expect(await run(10)).toBe(false);
});
