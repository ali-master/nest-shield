import { expect, it } from "vite-plus/test";
import { SettledReservations } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover settlement behavior", async () => {
  const [state, peer] = redisPair();
  const r = new SettledReservations(state),
    l = { key: "a", limit: 2, windowMs: 60000 },
    a = await r.reserve(l, 2, 5000);
  await expect(r.commit(a, 3)).rejects.toThrow("consumption");
  await r.commit(a, 1);
  await expect(r.refund(a)).rejects.toThrow("receipt");
  await new SettledReservations(peer).refund(await r.reserve(l, 1, 1000));
});
