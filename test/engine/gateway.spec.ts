import { expect, it } from "vite-plus/test";
import { AIGateway, ModelPolicies, TokenBudget } from "../../src/index.js";
it("reserve before calls and settle provider usage", async () => {
  const a = { tenant: "a", user: "b" };
  const b = new TokenBudget({ limit: 5, windowMs: 60000 });
  const usage = { input: 1, output: 1 };
  const g = new AIGateway(
    new Map(["x", "y"].map((key) => [key, async (text) => ({ text, usage })])),
    new ModelPolicies({ x: [b], y: [b] }),
  );
  expect(await g.generate(a, "x", "ok", { input: 2, output: 3 })).toBe("ok");
  await g.generate(a, "y", "ok", usage);
  expect(b.usage(a)).toEqual({ input: 2, output: 2 });
  await expect(g.generate(a, "x", "ok", usage)).rejects.toThrow("tokens");
  await expect(g.generate(a, "z", "", usage)).rejects.toThrow("Unknown");
});
