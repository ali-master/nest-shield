import { expect, it } from "vite-plus/test";
import { DistributedIdempotency } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover lease heartbeat behavior", async () => {
  const [state, peer] = redisPair();
  let renew!: () => Promise<void>;
  const op = new DistributedIdempotency<number>(state, 5000);
  await op.execute("s", "k", "a", async (heartbeat) => {
    renew = heartbeat;
    await heartbeat();
    await expect(
      new DistributedIdempotency<number>(peer, 5000).execute("s", "k", "a", async () => 2),
    ).rejects.toThrow("progress");
    return 1;
  });
  await expect(renew()).rejects.toThrow("lost");
});
