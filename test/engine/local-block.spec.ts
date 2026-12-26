import { expect, it } from "vite-plus/test";
import { LocalQuotaBlock } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover local block behavior", async () => {
  const [state, peer] = redisPair();
  const a = new LocalQuotaBlock(state, "x", 3, 2, 60000),
    b = new LocalQuotaBlock(peer, "x", 3, 2, 60000);
  expect(await Promise.all([a.consume(), a.consume()])).toEqual([1, 0]);
  expect(await b.consume()).toBe(0);
  await expect(a.consume()).rejects.toThrow("allocation");
});
