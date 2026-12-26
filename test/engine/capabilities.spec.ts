import { expect, it } from "vite-plus/test";
import { negotiateState } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover capabilities behavior", async () => {
  const [state, peer] = redisPair();
  expect((await negotiateState(state, 3)).keys).toBe(3);
  await expect(negotiateState(peer, 513)).rejects.toThrow("limit");
});
