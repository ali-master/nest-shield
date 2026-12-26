import { expect, it } from "vite-plus/test";
import { LabelBudget } from "../../src/index.js";
it("group overflow and normalize key order", async () => {
  const b = new LabelBudget(1);
  const labels = { verb: "GET", path: "orders" };
  expect(b.labels(labels)).toEqual(labels);
  expect(b.labels({ path: "orders", verb: "GET" })).toEqual(labels);
  expect(b.labels({ ...labels, path: "new" })).toEqual({
    verb: "__overflow__",
    path: "__overflow__",
  });
});
