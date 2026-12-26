import { expect, it } from "vite-plus/test";
import { outboundGet } from "../../src/index.js";
it("block cross-origin redirects before dispatch", async () => {
  const origin = "https://api.example";
  const calls: string[] = [];
  const send = async (url: Parameters<typeof fetch>[0]) => {
    calls.push(url instanceof URL ? url.href : typeof url === "string" ? url : url.url);
    return Response.redirect("https://other.example");
  };
  await expect(outboundGet(origin, [origin], 2, send)).rejects.toThrow("Disallowed");
  expect(calls).toEqual([`${origin}/`]);
  await expect(outboundGet("http://api.example", [origin], 0, send)).rejects.toThrow("Disallowed");
  await expect(outboundGet(origin, [origin], 0, send)).rejects.toThrow("Invalid redirect");
  expect((await outboundGet(origin, [origin], 1, async () => new Response("ok"))).status).toBe(200);
});
