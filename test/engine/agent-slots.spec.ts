import { expect, it } from "vite-plus/test";
import { WorkflowSlots } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover agent slots behavior", async () => {
  const [state, peer] = redisPair();
  const a = new WorkflowSlots(state, 1, 1),
    b = new WorkflowSlots(peer, 1, 1);
  await a.run("w", "agent", async () => {
    await expect(b.run("w", "agent", async () => 1)).rejects.toThrow();
    expect(await b.run("w", "tool", async () => 2)).toBe(2);
  });
});
