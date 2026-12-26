import { expect, it } from "vite-plus/test";
import { uniqueQuery } from "../../src/index.js";
it("cover unique query behavior", async () => {
  expect(() => uniqueQuery("x=1&%78=2")).toThrow("Duplicate");
  expect(() => uniqueQuery("x[]=1")).toThrow("Ambiguous");
  expect(uniqueQuery("x=1&x=2", ["x"]).get("x")).toEqual(["1", "2"]);
});
