import { expect, it } from "vite-plus/test";
import { coalesceAcross } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover shared coalescing behavior", async () => {
  const [state, peer] = redisPair();
  let calls = 0;
  const work = async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 40));
    return 5;
  };
  expect(await Promise.all([state, peer].map((s) => coalesceAcross(s, "u", "key", work)))).toEqual([
    5, 5,
  ]);
  expect(calls).toBe(1);
});
