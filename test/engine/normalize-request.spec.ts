import { expect, it } from "vite-plus/test";
import { canonicalRequest } from "../../src/index.js";
it("cover normalize request behavior", async () => {
  expect(canonicalRequest("/a/../b?c=1&a=2", { X: " x " }, ["x"])).toBe(
    canonicalRequest("/b?a=2&c=1", { x: "x" }, ["x"]),
  );
  expect(() => canonicalRequest("//x", {})).toThrow("path");
});
