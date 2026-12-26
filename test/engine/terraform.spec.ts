import { expect, it } from "vite-plus/test";
import { terraformResource } from "../../src/index.js";
it("cover terraform behavior", async () => {
  expect(terraformResource("service", "api", { a: 1 })).toMatchObject({
    resource: { shield_service: { api: { name: "api", document: '{"a":1}' } } },
  });
  expect(() => terraformResource("policy", "../", {})).toThrow("name");
});
it("keeps literal terraform template strings in generated documents", () => {
  const value = terraformResource("policy", "demo", { field: `\${value} %{if}` });
  expect(value.resource.shield_policy.demo.document).toContain(`$\${value} %%{if}`);
});
