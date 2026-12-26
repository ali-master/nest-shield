import { expect, it } from "vite-plus/test";
import { validatedOutput } from "../../src/index.js";
it("cover tool output behavior", async () => {
  const { z } = await import("zod");
  expect(
    await validatedOutput(async () => ({ n: 1, secret: 2 }), z.object({ n: z.number() }), 20),
  ).toEqual({ n: 1 });
  await expect(validatedOutput(async () => 2, z.string(), 4)).rejects.toThrow("Invalid");
  await expect(validatedOutput(async () => "abc", z.string(), 4)).rejects.toThrow("output");
});
