import { expect, it } from "vite-plus/test";
import { retrievalBudget } from "../../src/index.js";
it("cover rag budget behavior", async () => {
  const rows = [
    { tokens: 2, cost: 1 },
    { tokens: 3, cost: 1 },
  ];
  expect(retrievalBudget(rows, 2, 4, 2)).toEqual(rows.slice(0, 1));
  expect(retrievalBudget(rows, 2, 6, 0)).toEqual([]);
  expect(() => retrievalBudget(rows, -1, 2, 2)).toThrow("amount");
});
