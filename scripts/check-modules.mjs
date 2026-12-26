import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
const version = "3.0.0";
for (const [id, symbol] of Object.entries({
  engine: "DistributedQuotaLedger",
  policies: "simulatePolicies",
  "plugin-sdk": "PluginRegistry",
})) {
  const cwd = mkdtempSync(join(tmpdir(), "shield-module-"));
  try {
    const name = `@usex/nest-shield-${id}`;
    const file = resolve("packages/dist", `${name.slice(1).replace("/", "-")}-${version}.tgz`);
    writeFileSync(join(cwd, "package.json"), JSON.stringify({ private: true, type: "module" }));
    const run = (bin, args) => execFileSync(bin, args, { cwd, stdio: "inherit" });
    run("npm", ["install", "--no-audit", "--no-fund", "--ignore-scripts", file, "@types/node@24"]);
    const manifest = JSON.parse(
      readFileSync(join(cwd, "node_modules", name, "package.json"), "utf8"),
    );
    assert.equal(manifest.version, version);
    const source = `import {${symbol}} from "${name}";if(typeof ${
      symbol
    }!=="function") throw Error("Missing export");`;
    writeFileSync(join(cwd, "check.ts"), source);
    run(resolve("node_modules/.bin/tsc"), [
      "--noEmit",
      "--strict",
      "--target",
      "es2023",
      "--module",
      "nodenext",
      "--types",
      "node",
      "check.ts",
    ]);
    run(process.execPath, ["--input-type=module", "-e", source]);
    if (process.env.SHIELD_TEST_BUN === "1") run("bun", ["-e", source]);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
