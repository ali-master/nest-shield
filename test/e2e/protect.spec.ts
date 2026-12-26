import { expect, it } from "vite-plus/test";
import { Protect } from "../../src/index.js";
it("cover protect behavior", async () => {
  class Demo {
    @Protect({
      rateLimit: { algorithm: "token-bucket", capacity: 1, refill: 1, intervalMs: 60000 },
      timeout: 500,
      concurrency: { limit: 1 },
    })
    async run() {
      return 42;
    }
  }
  const a = new Demo();
  expect(await a.run()).toBe(42);
  await expect(a.run()).rejects.toThrow("Budget");
  expect(await new Demo().run()).toBe(42);
});
