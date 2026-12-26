import { expect, it } from "vite-plus/test";
import { QuotaLedger, validatePolicy } from "../../src/index.js";
import { readFileSync } from "node:fs";
it("uses standalone policy contracts", () => {
  const defs = JSON.parse(readFileSync("packages/modules.json", "utf8"));
  expect(defs.engine.dependencies).not.toContain("@nestjs/common");
  expect(defs.policies.dependencies).toEqual(["zod", "yaml"]);
  expect(defs.policies.entries).toContain("policies");
  const { rules } = validatePolicy({ rules: [{ id: "api", limit: 1, period: 20, by: ["user"] }] });
  expect(new QuotaLedger().consume({ user: "a" }, rules)).toHaveLength(1);
});
