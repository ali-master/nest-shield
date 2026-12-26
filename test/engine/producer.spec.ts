import { expect, it } from "vite-plus/test";
import { TokenBucket, publishLimited } from "../../src/index.js";
it("stop excess messages before dispatch", async () => {
  const b = new TokenBucket(2, 1, 60000);
  let count = 0;
  const run = (topic: string) => publishLimited(b, topic, 2, async () => ++count);
  expect(await run("a")).toBe(1);
  await expect(run("a")).rejects.toThrow("tokens");
  expect(await run("b")).toBe(2);
});
