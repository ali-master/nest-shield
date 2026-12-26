import { expect, it } from "vite-plus/test";
import { PolicyRepository } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("reject overwrites across independent clients", async () => {
  const [x, y] = redisPair();
  const repo = new PolicyRepository(x, "orders");
  const peer = new PolicyRepository(y, "orders");
  const doc = { rules: [{ id: "cart", by: ["user"], period: 1000, limit: 10 }] };
  await repo.save(1, doc, "editor");
  expect((await peer.read(1)).policy).toEqual(doc);
  await expect(peer.save(1, doc, "other")).rejects.toThrow("exists");
  await expect(repo.save(2, {}, "a")).rejects.toMatchObject({ name: "ZodError" });
  await expect(peer.read(2)).rejects.toThrow("missing");
});
