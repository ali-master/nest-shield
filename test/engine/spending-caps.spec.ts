import { expect, it } from "vite-plus/test";
import { spendWithin } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover spending caps behavior", async () => {
  const [state, peer] = redisPair();
  const caps = { daily: 3, monthly: 5, organization: 4 };
  await spendWithin(state, "o", "a", 3, caps);
  await expect(spendWithin(peer, "o", "b", 2, caps)).rejects.toThrow("spend");
  expect(await spendWithin(state, "o", "b", 1, caps)).toEqual([1, 1, 4]);
});
