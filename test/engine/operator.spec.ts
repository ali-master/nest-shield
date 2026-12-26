import { expect, it } from "vite-plus/test";
import { reconcileResource } from "../../src/index.js";
it("preserve foreign objects and skip matching state", async () => {
  const r = {
    metadata: { namespace: "lab", name: "api", uid: "one" },
    spec: { rules: [{ id: "a", by: ["user"], period: 10, limit: 4 }] },
  };
  let row: any;
  const c = {
    read: async () => row,
    write: async (body: unknown) => {
      row = body;
    },
  };
  expect(await reconcileResource(r, c)).toBe(true);
  expect(await reconcileResource(r, c)).toBe(false);
  row.data = {};
  expect(await reconcileResource(r, c)).toBe(true);
  r.metadata.uid = "other";
  await expect(reconcileResource(r, c)).rejects.toThrow("Foreign");
});
