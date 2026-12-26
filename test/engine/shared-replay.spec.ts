import { expect, it } from "vite-plus/test";
import { createHmac, randomBytes } from "node:crypto";
import { DistributedReplayGuard } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("rejects forged traffic without burning a valid nonce", async () => {
  const key = randomBytes(32);
  const guards = redisPair().map((s) => new DistributedReplayGuard(s, key));
  const timestamp = Date.now();
  const body = Buffer.from("data");
  const scope = "api",
    nonce = "1";
  const signature = createHmac("sha256", key)
    .update(`${JSON.stringify([scope, nonce, timestamp])}\n`)
    .update(body)
    .digest("hex");
  const req = { timestamp, scope, nonce, body, signature };
  await expect(guards[0].verify({ ...req, body: Buffer.from("bad") })).rejects.toThrow("signature");
  const results = await Promise.allSettled(guards.map((g) => g.verify(req)));
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  await expect(guards[0].verify(req)).rejects.toThrow("Replayed");
});
