import { expect, it } from "vite-plus/test";
import { SemanticCache } from "../../src/index.js";
it("expire vectors and separate access boundaries", async () => {
  let n = 1;
  const c = new SemanticCache(2, 0.9, () => n);
  c.put("u", [1, 0], "yes", 5);
  expect(c.get("u", [1, 0.1])).toBe("yes");
  expect(c.get("v", [1, 0])).toBeUndefined();
  expect(c.get("u", [0, 1])).toBeUndefined();
  n = 6;
  expect(c.get("u", [1, 0])).toBeUndefined();
  expect(() => c.get("u", [0, 0])).toThrow("embedding");
});
