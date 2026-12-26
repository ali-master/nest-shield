import { it, expect } from "vite-plus/test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
it("creates once, inspects, benchmarks and returns a failing doctor status", () => {
  const cwd = mkdtempSync(join(tmpdir(), "shield-cli-"));
  try {
    const run = (...args: string[]) =>
      spawnSync(
        process.execPath,
        [fileURLToPath(new URL("../../src/tooling/cli.js", import.meta.url)), ...args],
        { cwd, encoding: "utf8" },
      );
    expect(run("init").status).toBe(0);
    expect(run("init").stderr).toContain("already exists");
    expect(JSON.parse(run("inspect").stdout).rules[0].limit).toBe(100);
    expect(run("doctor").status).toBe(1);
    expect(run("unknown").status).toBe(1);
    expect(JSON.parse(run("benchmark", "10").stdout)).toHaveLength(5);
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});
