import { expect, it } from "vite-plus/test";
import { AgentLoopGuard } from "../../src/index.js";
it("bound alternating cycles and unique calls", async () => {
  const a = new AgentLoopGuard(10, 2);
  for (const t of ["a", "b", "a"]) a.check(t, "key");
  expect(() => a.check("b", "key")).toThrow("agent loop");
  expect(() => a.check("c", "key")).toThrow("agent calls");
  const b = new AgentLoopGuard(1);
  b.check("a", "x");
  expect(() => b.check("a", "y")).toThrow("agent calls");
});
