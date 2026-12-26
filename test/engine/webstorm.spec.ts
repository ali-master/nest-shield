import { expect, it } from "vite-plus/test";
import { Timeout } from "../../src/index.js";
import { readFileSync } from "node:fs";
it("provides a typescript template and schema", () => {
  const read = (name: string) => readFileSync(`editors/webstorm/${name}.xml`, "utf8");
  expect(read("NestShield")).toContain("@Timeout($MS$)");
  expect(typeof Timeout(100)).toBe("function");
  expect(read("jsonSchemas")).toContain("editors/vscode/schema.json");
  expect(read("jsonSchemas")).toContain("nestshield.json");
});
