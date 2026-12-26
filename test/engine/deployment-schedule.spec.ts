import { expect, it } from "vite-plus/test";
import {
  PolicyRepository,
  DeploymentSchedule,
  PolicyChannel,
  ReviewedDeployment,
} from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("activate a pinned revision once when due", async () => {
  const [x, y] = redisPair();
  const repo = new PolicyRepository(x, "orders");
  const peer = new PolicyRepository(y, "orders");
  const doc = { rules: [{ id: "cart", by: ["user"], period: 1000, limit: 10 }] };
  await repo.save(1, doc, "editor");
  const a = new DeploymentSchedule(new PolicyChannel(repo));
  const b = new DeploymentSchedule(new PolicyChannel(peer));
  await a.schedule(1, Date.now() + 60000);
  expect(await b.tick()).toBe(false);
  await a.schedule(1, 1);
  await expect(b.tick()).rejects.toThrow("approval");
  await new ReviewedDeployment(new PolicyChannel(repo)).approve(1, "r");
  expect(await b.tick()).toBe(true);
  expect(await a.tick()).toBe(false);
});
