import { expect, it } from "vite-plus/test";
import { shieldFunctions, functionState, SharedBucket } from "../../src/index.js";
import { Redis } from "ioredis";
import { port } from "./redis-fixture.js";
it.skipIf(!port)("run redis functions", async () => {
  const c = new Redis(port, "127.0.0.1");
  try {
    await c.call("FUNCTION", "LOAD", "REPLACE", shieldFunctions);
    const b = new SharedBucket(functionState(c, crypto.randomUUID()), "r", 1, 1, 60000);
    expect(await b.charge("x")).toBe(0);
    await expect(b.charge("x")).rejects.toThrow("Budget");
  } finally {
    c.disconnect();
  }
});
