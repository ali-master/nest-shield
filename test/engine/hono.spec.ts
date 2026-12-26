import { expect, it } from "vite-plus/test";
import { honoProtection, elysiaProtection } from "../../src/index.js";
it("cover hono behavior", async () => {
  const request = new Request("https://example.test/"),
    deny = async () => ({ allow: false, status: 403 }) as const;
  expect((await elysiaProtection(deny)({ request }))?.status).toBe(403);
  expect((await honoProtection(deny)({ req: { raw: request } }, async () => {}))?.status).toBe(403);
});
