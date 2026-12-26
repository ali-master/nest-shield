import { expect, it } from "vite-plus/test";
import { SharedBucket } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover shared bucket behavior", async () => {
  const [state, peer] = redisPair();
  const make = (s: typeof state) => new SharedBucket(s, "r", 1, 1, 60000);
  const results = await Promise.allSettled([make(state).charge("x"), make(peer).charge("x")]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
});
