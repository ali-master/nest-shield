import { expect, it } from "vite-plus/test";
import { evaluateGate } from "../../src/index.js";
it("cover adapter behavior", async () => {
  const input = { method: "GET", headers: {}, url: "/a" };
  expect(
    await evaluateGate(
      async (r) => (r.method === "GET" ? { allow: true } : { allow: false, status: 403 }),
      input,
    ),
  ).toEqual({ allow: true });
  await expect(
    evaluateGate(async () => ({ allow: false, status: 404 }) as never, input),
  ).rejects.toThrow("Invalid");
});
