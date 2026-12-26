import { expect, it } from "vite-plus/test";
import { PolicyRepository, PolicyAccess, PolicyChannel } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("separate editors reviewers and publishers", async () => {
  const [x, y] = redisPair();
  const repo = new PolicyRepository(x, "orders");
  const peer = new PolicyRepository(y, "orders");
  const doc = { rules: [{ id: "cart", by: ["user"], period: 1000, limit: 10 }] };
  await repo.save(1, doc, "editor");
  const access = new PolicyAccess(
    new PolicyChannel(peer),
    new Map([
      ["dev", ["edit", "read"]],
      ["ops", ["publish"]],
      ["lead", ["approve"]],
    ]),
  );
  const dev = access.as("e", ["dev"]);
  expect(() => dev.publish(1, 0)).toThrow("Permission");
  expect((await dev.read(1)).version).toBe(1);
  await access.as("r", ["lead"]).approve(1);
  expect((await access.as("p", ["ops"]).publish(1, 0)).generation).toBe(1);
  expect(() => access.as("x", []).read(1)).toThrow("Permission");
});
