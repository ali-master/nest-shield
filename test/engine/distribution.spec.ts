import { expect, it } from "vite-plus/test";
import { PolicyRepository, PolicyChannel } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("reject stale and repeated activations", async () => {
  const [x, y] = redisPair();
  const repo = new PolicyRepository(x, "orders");
  const peer = new PolicyRepository(y, "orders");
  const doc = { rules: [{ id: "cart", by: ["user"], period: 1000, limit: 10 }] };
  await repo.save(1, doc, "editor");
  const a = new PolicyChannel(repo),
    b = new PolicyChannel(peer);
  await a.publish(1, 0);
  const versions: number[] = [];
  expect(await b.sync((r) => versions.push(r.version))).toBe(true);
  expect(await b.sync(() => {})).toBe(false);
  expect(versions).toEqual([1]);
  await expect(a.publish(1, 0)).rejects.toThrow("Stale");
});
