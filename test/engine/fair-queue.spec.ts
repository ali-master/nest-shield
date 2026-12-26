import { it, expect } from "vite-plus/test";
import { FairQueue } from "../../src/index.js";
it("rotates clients without reordering a client and frees cancelled waiters", async () => {
  const q = new FairQueue(1, 4, 2);
  const order: string[] = [];
  const call = (k: string, signal?: AbortSignal) => q.run(k[0], async () => order.push(k), signal);
  const c = new AbortController();
  const a = call("a1"),
    b = call("a2"),
    cancel = call("c", c.signal),
    d = call("a3"),
    e = call("b1");
  const full = call("a4");
  c.abort(new Error("cancelled"));
  await expect(cancel).rejects.toThrow("cancelled");
  await expect(full).rejects.toThrow("capacity");
  await Promise.all([a, b, d, e]);
  expect(order).toEqual(["a1", "b1", "a2", "a3"]);
});
