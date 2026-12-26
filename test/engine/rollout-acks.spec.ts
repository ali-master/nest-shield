import { expect, it } from "vite-plus/test";
import { RolloutAcks } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover rollout acks behavior", async () => {
  const [state, peer] = redisPair();
  await new RolloutAcks(state, "s").ack(1, "a", 5000);
  const b = new RolloutAcks(peer, "s");
  expect(await b.missing(1, ["a", "b"])).toEqual(["b"]);
  expect(await b.missing(2, ["a"])).toEqual(["a"]);
});
