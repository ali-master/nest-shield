import { expect, it } from "vite-plus/test";
import { ExportHealth } from "../../src/index.js";
it("surface slow and failed deliveries", async () => {
  let n = 0;
  const h = new ExportHealth(10, () => n);
  await h.send(4, async () => {
    n = 15;
    return 3;
  });
  await expect(
    h.send(3, async () => {
      throw Error("offline");
    }),
  ).rejects.toThrow("offline");
  expect(h.snapshot()).toMatchObject({ failures: 1, dropped: 4, slow: 1, pending: 0 });
});
