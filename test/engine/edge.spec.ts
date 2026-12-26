import { expect, it } from "vite-plus/test";
import { edgeProtection, edgeWindow } from "../../src/index.js";
it("cover edge behavior", async () => {
  const run = edgeProtection(
    edgeWindow(1, 60000, (r) => r.url, 1),
    async () => new Response("ok"),
  );
  const r = new Request("https://a.test");
  expect((await run(r)).status).toBe(200);
  expect((await run(r)).status).toBe(429);
  expect((await run(new Request("https://b.test"))).status).toBe(503);
});
