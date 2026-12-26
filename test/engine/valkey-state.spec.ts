import { expect, it } from "vite-plus/test";
import { valkeyState, SharedBucket } from "../../src/index.js";
import { Redis } from "ioredis";
it.skipIf(!process.env.SHIELD_TEST_VALKEY_PORT)("exercise native valkey", async () => {
  const c = new Redis(Number(process.env.SHIELD_TEST_VALKEY_PORT), "127.0.0.1");
  try {
    const s = await valkeyState(c, crypto.randomUUID());
    expect(await new SharedBucket(s, "r", 1, 1, 10000).charge("x")).toBe(0);
  } finally {
    c.disconnect();
  }
});
