import { expect, it } from "vite-plus/test";
import { DistributedIdempotency, waitForDuplicate } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover duplicate wait behavior", async () => {
  const [state, peer] = redisPair();
  const c = new DistributedIdempotency<number>(state, 5000),
    b = new DistributedIdempotency<number>(peer, 5000);
  const a = c.execute("s", "k", "f", async () => {
    await expect(waitForDuplicate(b, "s", "k", "f", async () => 2, 10)).rejects.toThrow("timeout");
    return 1;
  });
  expect(await a).toBe(1);
  await expect(waitForDuplicate(b, "s", "k", "other", async () => 2, 100)).rejects.toThrow(
    "conflict",
  );
});
