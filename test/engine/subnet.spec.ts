import { expect, it } from "vite-plus/test";
import { subnetKey, TokenBucket } from "../../src/index.js";
it("cover subnet behavior", async () => {
  const b = new TokenBucket(1, 1, 60000);
  b.consume(subnetKey("10.0.0.1"));
  expect(() => b.consume(subnetKey("10.0.0.9"))).toThrow("Budget");
  expect(subnetKey("2001:db8::1")).toBe("2001:db8::/64");
  expect(() => subnetKey("::1", 24, 129)).toThrow("prefix");
});
