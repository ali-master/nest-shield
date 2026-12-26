import { expect, it } from "vite-plus/test";
import { orderStages } from "../../src/index.js";
it("cover stage graph behavior", async () => {
  expect(orderStages([{ name: "charge", after: ["check"] }, { name: "check" }])[0].name).toBe(
    "check",
  );
  expect(() => orderStages([{ name: "a", after: ["a"] }])).toThrow("cycle");
  expect(() => orderStages([{ name: "b", after: ["a"] }])).toThrow("Unknown");
});
