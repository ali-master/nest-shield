import { expect, it } from "vite-plus/test";
import { PolicyRepository, PolicyChannel, ReviewedDeployment } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("exclude authors from approval", async () => {
  const [x, y] = redisPair();
  const repo = new PolicyRepository(x, "orders");
  const peer = new PolicyRepository(y, "orders");
  const doc = { rules: [{ id: "cart", by: ["user"], period: 1000, limit: 10 }] };
  await repo.save(1, doc, "editor");
  const r = new ReviewedDeployment(new PolicyChannel(peer));
  await expect(r.approve(1, "editor")).rejects.toThrow("Independent");
  await expect(r.publish(1, 0)).rejects.toThrow("Missing");
  await r.approve(1, "b");
  expect((await r.publish(1, 0)).version).toBe(1);
});
