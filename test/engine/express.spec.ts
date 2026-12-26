import { expect, it } from "vite-plus/test";
import { expressProtection, fastifyProtection } from "../../src/index.js";
it("cover express behavior", async () => {
  const input = { url: "/", method: "GET", headers: {} },
    deny = async () => ({ allow: false, status: 429 }) as const;
  let status = 0;
  await fastifyProtection(deny)(input, {
    code: (n) => ({
      send: () => {
        status = n;
      },
    }),
  });
  expect(status).toBe(429);
  await new Promise<void>((ok, fail) =>
    expressProtection(async () => ({ allow: true }))(
      input,
      { status: () => ({ json: fail }) },
      (e) => (e ? fail(e) : ok()),
    ),
  );
});
