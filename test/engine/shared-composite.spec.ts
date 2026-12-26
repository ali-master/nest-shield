import { expect, it } from "vite-plus/test";
import { SharedBucket, SharedGcra, chargeTogether } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover shared composite behavior", async () => {
  const [state, peer] = redisPair();
  const b = new SharedBucket(state, "b", 1, 1, 60000),
    g = new SharedGcra(state, "g", 60000);
  await g.charge("u");
  await expect(chargeTogether([b, g], "u")).rejects.toThrow("gcra");
  expect(await new SharedBucket(peer, "b", 1, 1, 60000).charge("u")).toBe(0);
});
