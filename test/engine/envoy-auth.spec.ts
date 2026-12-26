import { expect, it } from "vite-plus/test";
import { envoyAuthorization } from "../../src/index.js";
it("cover envoy auth behavior", async () => {
  const s = envoyAuthorization(async (h) => h.method === "GET");
  const call = (method: string) =>
    new Promise((resolve) =>
      s.check({ request: { attributes: { request: { http: { method, path: "/" } } } } }, (_, r) =>
        resolve(r),
      ),
    );
  expect(await call("GET")).toEqual({ status: { code: 0 } });
  expect(await call("POST")).toMatchObject({ status: { code: 7 } });
});
