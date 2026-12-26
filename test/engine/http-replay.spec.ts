import { expect, it } from "vite-plus/test";
import { replayHttp, DistributedIdempotency } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover http replay behavior", async () => {
  const [state, peer] = redisPair();
  const work = async () => ({
    status: 201,
    headers: { location: "/a", "set-cookie": "private" },
    body: { a: 1 },
  });
  const a = await replayHttp(new DistributedIdempotency(state, 5000), "u", "1", "x", work);
  expect(a.headers).toEqual({ location: "/a" });
  expect(
    await replayHttp(new DistributedIdempotency(peer, 5000), "u", "1", "x", async () => {
      throw new Error("duplicate");
    }),
  ).toEqual(a);
});
