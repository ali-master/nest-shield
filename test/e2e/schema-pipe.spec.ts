import { expect, it } from "vite-plus/test";
import { ShieldSchemaPipe } from "../../src/index.js";
import { z } from "zod";
it("transforms validated data without exposing values", async () => {
  const p = new ShieldSchemaPipe(z.strictObject({ id: z.coerce.number().int().positive() }));
  expect(await p.transform({ id: "42" })).toEqual({ id: 42 });
  await expect(p.transform({ id: 1, password: "secret" })).rejects.toThrow(
    /^Request does not match schema$/,
  );
});
