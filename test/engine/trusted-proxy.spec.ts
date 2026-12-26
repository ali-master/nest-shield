import { expect, it } from "vite-plus/test";
import { clientAddress } from "../../src/index.js";
it("cover trusted proxy behavior", async () => {
  expect(clientAddress("10.0.0.1", "1.1.1.1, 8.8.8.8", ["10.0.0.0/8"])).toBe("8.8.8.8");
  expect(clientAddress("::ffff:8.8.8.8", "bad", [])).toBe("8.8.8.8");
  expect(() => clientAddress("10.0.0.1", "bad", ["10.0.0.0/8"])).toThrow("address");
});
