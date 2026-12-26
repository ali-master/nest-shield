import { expect, it } from "vite-plus/test";
import { AtomicAdmission } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover atomic admission behavior", async () => {
  const [state, peer] = redisPair();
  const a = new AtomicAdmission(state),
    b = new AtomicAdmission(peer),
    l = { key: "user", limit: 1, windowMs: 60000 },
    g = { ...l, key: "global" };
  await a.reserve(g, 1, 10000);
  await expect(b.reserveAll([l, g], 1, 1000)).rejects.toThrow("reservation");
  const r = await a.reserveAll([l, { ...g, key: "other" }], 1, 1000);
  await expect(b.refund({ ...r, keys: ["user"] })).rejects.toThrow("receipt");
  await b.refund(r);
});
