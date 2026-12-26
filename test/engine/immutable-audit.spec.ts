import { expect, it } from "vite-plus/test";
import { archiveAudit } from "../../src/index.js";
it("cover immutable audit behavior", async () => {
  const writer = { putObject: async (p: unknown) => p },
    event = { id: "e", data: 1 };
  expect(await archiveAudit(writer, "bucket", event, new Date(Date.now() + 10000))).toMatchObject({
    IfNoneMatch: "*",
    ObjectLockMode: "COMPLIANCE",
    Key: "audit/e.json",
  });
  expect(() => archiveAudit(writer, "bucket", event, new Date(0))).toThrow("retention");
});
