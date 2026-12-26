import { expect, it } from "vite-plus/test";
import { validatePolicy } from "../../src/index.js";
import { readFileSync } from "node:fs";
import { Ajv } from "ajv";
it("associates the policy schema", () => {
  const read = (path: string) => JSON.parse(readFileSync(`editors/vscode/${path}`, "utf8"));
  const binding = read("package.json").contributes.jsonValidation[0];
  expect(binding.fileMatch).toBe("nestshield.json");
  const valid = new Ajv().compile(read(binding.url));
  const sample = { rules: [{ id: "api", limit: 1, period: 20, by: ["user"] }] };
  expect(valid(validatePolicy(sample))).toBe(true);
  expect(valid({ rules: [] })).toBe(false);
  expect(read("routes.json").Retry.body[0]).toContain("attempts:");
  expect(read("routes.json").Timeout.body[0]).toContain("@Timeout");
});
