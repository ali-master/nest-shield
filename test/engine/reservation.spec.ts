import { expect, it } from "vite-plus/test";
import { Reservations } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover reservation behavior", async () => {
  const [state, peer] = redisPair();
  const r = new Reservations(state),
    l = { key: "a", limit: 2, windowMs: 60000 };
  expect((await r.reserve(l, 2, 10000)).token).toBeTruthy();
  await expect(new Reservations(peer).reserve(l, 1, 1000)).rejects.toThrow("reservation");
});
