import { expect, it } from "vite-plus/test";
import {
  publishReviewed,
  PolicyRepository,
  ReviewedDeployment,
  PolicyChannel,
} from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover separate duties behavior", async () => {
  const [state] = redisPair();
  const repo = new PolicyRepository(state, "p"),
    c = new PolicyChannel(repo);
  await repo.save(1, { rules: [{ id: "a", limit: 1, period: 1000, by: ["user"] }] }, "alice");
  await new ReviewedDeployment(c).approve(1, "bob");
  await expect(publishReviewed(c, 1, 0, "alice")).rejects.toThrow("Independent");
  await expect(publishReviewed(c, 1, 0, "bob")).rejects.toThrow("Independent");
  expect((await publishReviewed(c, 1, 0, "eve")).version).toBe(1);
});
