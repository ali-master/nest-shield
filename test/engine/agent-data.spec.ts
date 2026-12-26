import { expect, it } from "vite-plus/test";
import { agentProjection } from "../../src/index.js";
it("cover agent data behavior", async () => {
  const g = new Map([["bot", new Map([["a", ["name"]]])]]);
  expect(agentProjection(g, "bot", "a", { name: "x", token: "private" })).toEqual({ name: "x" });
  expect(() => agentProjection(g, "bot", "b", {})).toThrow("denied");
});
