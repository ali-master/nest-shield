import { expect, it } from "vite-plus/test";
import { RepeatedQueries } from "../../src/index.js";
it("isolate concurrent requests and emit once", async () => {
  const seen: string[] = [];
  const q = new RepeatedQueries(2, (id) => seen.push(id));
  await Promise.all(
    [1, 3].map((n) =>
      q.run(async () => {
        for (let i = 0; i < n; i++) {
          await Promise.resolve();
          q.observe(`select ${String(i)}`);
        }
      }),
    ),
  );
  expect(seen).toHaveLength(1);
  expect(seen[0]).toHaveLength(64);
});
