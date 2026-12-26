import { expect, it } from "vite-plus/test";
import { queryFingerprint } from "../../src/index.js";
it("normalize numbers comments quotes and bindings", async () => {
  expect(queryFingerprint("SELECT * FROM x where id=12 -- secret")).toBe(
    queryFingerprint("select * from x WHERE id = $1"),
  );
  expect(queryFingerprint("select 'private'")).toBe(queryFingerprint("select 'a''b'"));
  expect(queryFingerprint("select x")).not.toBe(queryFingerprint("delete x"));
  expect(() => queryFingerprint(" ")).toThrow("statement");
});
