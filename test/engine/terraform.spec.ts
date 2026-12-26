import { expect, it } from "vite-plus/test";
import { terraformResource } from "../../src/index.js";
it("cover terraform behavior", async () => {
  expect(terraformResource("service", "api", { a: 1 })).toMatchObject({
    resource: { shield_service: { api: { name: "api", document: '{"a":1}' } } },
  });
  expect(() => terraformResource("policy", "../", {})).toThrow("name");
});
