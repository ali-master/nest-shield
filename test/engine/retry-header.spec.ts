import { expect, it } from "vite-plus/test";
import { RetryAllowance } from "../../src/index.js";
it("cover retry header behavior", async () => {
  const a = new RetryAllowance(3, "9");
  expect(a.take()).toBe(true);
  expect(new RetryAllowance(5, a.delegate(2)).header()).toBe("2");
  expect(a.take()).toBe(false);
  expect(() => new RetryAllowance(1, "-1")).toThrow("Invalid");
});
