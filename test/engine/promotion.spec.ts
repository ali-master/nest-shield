import { expect, it } from "vite-plus/test";
import {
  EnvironmentPipeline,
  PolicyRepository,
  PolicyChannel,
  ReviewedDeployment,
} from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("requires explicit target activation", async () => {
  const [state] = redisPair();
  const stages = ["dev", "stage", "prod"].map(
    (name) => new PolicyChannel(new PolicyRepository(state, name)),
  );
  const pipeline = new EnvironmentPipeline(stages);
  await stages[0].repo.save(1, { rules: [{ id: "a", by: ["user"], period: 10, limit: 1 }] }, "dev");
  await stages[0].publish(1, 0);
  await expect(pipeline.promote("dev", "prod", 1, 1, "u")).rejects.toThrow("path");
  await expect(pipeline.promote("dev", "stage", 2, 1, "u")).rejects.toThrow("Stale");
  const { draft } = await pipeline.promote("dev", "stage", 1, 2, "u");
  expect(draft.policy).toEqual((await stages[0].repo.read(1)).policy);
  expect((await stages[1].current()).version).toBe(0);
  const review = new ReviewedDeployment(stages[1]);
  await expect(review.publish(2, 0)).rejects.toThrow("approval");
  await review.approve(2, "lead");
  await review.publish(2, 0);
  expect((await pipeline.promote("stage", "prod", 1, 1, "u")).sourceVersion).toBe(2);
});
