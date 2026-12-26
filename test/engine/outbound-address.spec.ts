import { expect, it } from "vite-plus/test";
import { outboundTarget } from "../../src/index.js";
it("cover outbound address behavior", async () => {
  const hosts = ["a.test"];
  const a = await outboundTarget("https://a.test", hosts, async () => ["8.8.8.8"]);
  expect(a.address).toBe("8.8.8.8");
  await expect(
    outboundTarget("/path", hosts, async () => ["8.8.8.8", "::1"], a.url),
  ).rejects.toThrow("Address");
  await expect(outboundTarget("//evil.test", hosts, undefined, a.url)).rejects.toThrow(
    "Destination",
  );
});
