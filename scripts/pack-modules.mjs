import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync, mkdtempSync } from "node:fs";
import { join, dirname, normalize } from "node:path";
import { parse } from "@babel/parser";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const root = read("package.json");
const definitions = read("packages/modules.json");
const out = join(process.cwd(), "packages/dist");
mkdirSync(out, { recursive: true });
for (const [id, { entries, dependencies }] of Object.entries(definitions)) {
  const dir = mkdtempSync(join(out, `${id}-`));
  try {
    const copied = new Set();
    function copy(module) {
      if (copied.has(module)) return;
      if (!/^(engine|distributed)\/[a-z0-9.-]+$/.test(module))
        throw Error(`Unexpected module ${module}`);
      copied.add(module);
      for (const ext of [".js", ".d.ts"]) {
        const src = join("dist", module + ext);
        const target = join(dir, module + ext);
        mkdirSync(dirname(target), { recursive: true });
        copyFileSync(src, target);
        const ast = parse(readFileSync(src, "utf8"), {
          sourceType: "module",
          plugins: ext === ".js" ? [] : [["typescript", { dts: true }]],
        });
        for (const statement of ast.program.body) {
          const fileName = statement.source?.value;
          if (!fileName) continue;
          if (fileName.startsWith("."))
            copy(
              normalize(join(dirname(module), fileName.replace(/\.js$/, ""))).replaceAll("\\", "/"),
            );
          else if (!fileName.startsWith("node:") && !dependencies.includes(fileName))
            throw Error(`Undeclared dependency ${fileName}`);
        }
      }
    }
    for (const name of entries) copy(`engine/${name}`);
    const exportsText = `${entries.map((name) => `export * from "./engine/${name}.js";`).join("\n")}\n`;
    for (const name of ["index.js", "index.d.ts"]) writeFileSync(join(dir, name), exportsText);
    if (id === "cli") copyFileSync("scripts/policy-cli.mjs", join(dir, "cli.mjs"));
    const pkg = {
      ...(id === "cli" ? { bin: { "shield-policy": "./cli.mjs" } } : {}),
      name: `@usex/nest-shield-${id}`,
      version: "4.0.0",
      type: "module",
      license: root.license,
      engines: root.engines,
      exports: { ".": { types: "./index.d.ts", default: "./index.js" } },
      types: "./index.d.ts",
      dependencies: Object.fromEntries(dependencies.map((name) => [name, root.dependencies[name]])),
    };
    writeFileSync(join(dir, "package.json"), JSON.stringify(pkg, null, 2));
    copyFileSync("LICENSE", join(dir, "LICENSE"));
    copyFileSync(
      definitions[id].symbol ? "docs/features/universal.md" : "docs/features/platform.md",
      join(dir, "README.md"),
    );
    execFileSync("npm", ["pack", "--ignore-scripts", "--pack-destination", out, "--silent"], {
      cwd: dir,
      stdio: "inherit",
    });
  } finally {
    rmSync(dir, { recursive: true });
  }
}
