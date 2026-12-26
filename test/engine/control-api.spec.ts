import { expect, it } from "vite-plus/test";
import { controlApi } from "../../src/index.js";
it("cover control api behavior", async () => {
  let row: unknown;
  const api = controlApi({
    authorize: async (_, h) => h === "token",
    read: async () => row,
    write: async (_, v) => {
      row = v;
    },
    remove: async () => {
      row = undefined;
    },
  });
  const url = "https://test/v1/services/api";
  expect((await api(new Request(url))).status).toBe(403);
  const call = (method: string, body?: string) =>
    api(
      new Request(url, {
        method,
        headers: { authorization: "token", "content-type": "application/json" },
        body,
      }),
    );
  expect((await call("PUT", "[]")).status).toBe(400);
  expect((await call("PUT", '{"x":1}')).status).toBe(204);
  expect(await (await call("GET")).json()).toEqual({ x: 1 });
  expect((await call("DELETE")).status).toBe(204);
  expect((await call("GET")).status).toBe(404);
});
