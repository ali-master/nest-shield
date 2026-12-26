import { expect, it } from "vite-plus/test";
import { persistedQuery } from "../../src/index.js";
it("cover persisted query behavior", async () => {
  const q = "{viewer{id}}",
    id = (await import("node:crypto")).createHash("sha256").update(q).digest("hex"),
    r = new Map([[id, q]]);
  expect(persistedQuery(r, id)).toBe(q);
  expect(() => persistedQuery(r, id, "bad")).toThrow("Unregistered");
  expect(() => persistedQuery(r, "bad")).toThrow("Unregistered");
});
