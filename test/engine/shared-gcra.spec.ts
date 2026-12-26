import { expect, it } from "vite-plus/test";
import { SharedGcra } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover shared gcra behavior", async () => {
  const [state, peer] = redisPair();
  await new SharedGcra(state, "a", 60000, 2).charge("u", 2);
  await expect(new SharedGcra(peer, "a", 60000, 2).charge("u")).rejects.toThrow("gcra");
});
