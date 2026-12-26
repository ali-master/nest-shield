import { it, expect } from "vite-plus/test";
import { redisPair, port } from "./redis-fixture.js";
import { DistributedIdempotency, BudgetExceeded } from "../../src/index.js";
it.skipIf(!port)("coordinates in-flight and completed calls across replicas", async () => {
  const [a, b] = redisPair().map((s) => new DistributedIdempotency<number>(s, 60000));
  let calls = 0;
  const read = async () => ++calls;
  const result = await a.execute("u", "k", "a", async () => {
    await expect(b.execute("u", "k", "a", read)).rejects.toBeInstanceOf(BudgetExceeded);
    return read();
  });
  expect(await b.execute("u", "k", "a", read)).toBe(result);
  expect(calls).toBe(1);
  await expect(b.execute("u", "k", "b", read)).rejects.toThrow("conflict");
  expect(await b.execute("v", "k", "a", read)).toBe(2);
});
