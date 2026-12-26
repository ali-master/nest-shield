import { it, expect } from "vite-plus/test";
import { HostTree } from "@angular-devkit/schematics";
import { nestAdd } from "../../src/tooling/nest-add.js";
it("preserves existing modules and policies over repeated runs", () => {
  const tree = new HostTree();
  const path = "apps/api/app.module.ts";
  tree.create(
    path,
    'import {Module} from "@nestjs/common";\n@Module({imports:[Other]}) export class AppModule {}',
  );
  tree.create("nestshield.json", "custom");
  const run = nestAdd({ sourceRoot: "apps/api" });
  run(tree);
  run(tree);
  expect(tree.readText(path).match(/ShieldModule\.forRoot/g)).toHaveLength(1);
  expect(tree.readText(path)).toContain("Other");
  expect(tree.readText("nestshield.json")).toBe("custom");
});
it("creates missing imports and rejects dynamic metadata", () => {
  const path = "src/app.module.ts";
  const tree = new HostTree();
  tree.create(path, "@Module({imports:load()}) export class AppModule {}");
  expect(() => nestAdd()(tree)).toThrow("static");
  expect(tree.exists("nestshield.json")).toBe(false);
  tree.overwrite(path, "@Module({}) export class AppModule {}");
  nestAdd()(tree);
  expect(tree.readText(path)).toContain("imports:");
  expect(tree.exists("nestshield.json")).toBe(true);
});
