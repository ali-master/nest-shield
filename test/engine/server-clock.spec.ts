import { expect, it } from "vite-plus/test";
import { serverClock } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover server clock behavior", async () => {
  const [state, peer] = redisPair();
  let t = 10;
  const c = await serverClock(state, () => t++);
  expect(c.uncertainty).toBe(0.5);
  const a = c.now();
  t += 500;
  expect(c.now() - a).toBe(501);
  expect(Math.abs((await peer.update("t", ["a"], (_, now) => ({ result: now }))) - a)).toBeLessThan(
    5000,
  );
});
