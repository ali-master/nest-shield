import { expect, it } from "vite-plus/test";
import { protectedTool } from "../../src/index.js";
import { z } from "zod";
it("checks parsed arguments", async () => {
  let calls = 0;
  const tool = protectedTool(
    "read",
    z.strictObject({ owner: z.string() }),
    async (id, _, args) => id === args.owner,
    async () => ++calls,
  );
  await expect(tool("u", { owner: "x" })).rejects.toThrow("denied");
  await expect(tool("u", { owner: "u", admin: true })).rejects.toThrow("denied");
  expect(await tool("u", { owner: "u" })).toBe(1);
});
