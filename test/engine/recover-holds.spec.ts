import { expect, it } from "vite-plus/test";
import { SettledReservations, recoverHolds } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover recover holds behavior", async () => {
  const [state, peer] = redisPair();
  const l = { key: "x", limit: 1, windowMs: 60000 };
  await new SettledReservations(state).reserve(l, 1, 100);
  await new Promise((r) => setTimeout(r, 140));
  expect(await recoverHolds(peer, ["x"])).toBe(1);
  expect(await recoverHolds(state, ["x"])).toBe(0);
});
