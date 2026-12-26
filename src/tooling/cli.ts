#!/usr/bin/env node
import { writeFileSync, readFileSync } from "node:fs";
import { benchmarkProtection } from "../engine/benchmark.js";
import { validatePolicy } from "../engine/policies.js";
import { shieldDoctor } from "./doctor.js";
import { starterPolicy } from "./starter.js";
const [command, arg, ...extra] = process.argv.slice(2);
const file = arg ?? "nestshield.json";
const print = (value: unknown) => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
async function main() {
  if (extra.length) throw new Error("Too many arguments");
  switch (command) {
    case "migrate": {
      if (!arg) throw new Error("Provide a TypeScript source file");
      const { planMigration } = await import("./migration.js");
      const plan = planMigration(readFileSync(file, "utf8"));
      print(plan);
      if (plan.some((item) => !item.replacement)) process.exitCode = 2;
      return;
    }
    case "init":
      writeFileSync(file, starterPolicy, { flag: "wx", mode: 0o600 });
      return print({ created: file });
    case "inspect":
    case "doctor": {
      const policy = JSON.parse(readFileSync(file, "utf8"));
      if (command === "inspect") {
        const { rules } = validatePolicy(policy);
        return print({
          rules: rules.map(({ id, by, limit, period }) => ({ id, by, limit, period })),
        });
      }
      const result = shieldDoctor(process.cwd(), policy);
      print(result);
      if (!result.ok) process.exitCode = 1;
      return;
    }
    case "benchmark":
      return print(benchmarkProtection(arg === undefined ? undefined : Number(arg)));
    default:
      if (command && command !== "--help") process.exitCode = 1;
      return print(
        "nestshield init|inspect|doctor [file] or nestshield benchmark [iterations] or nestshield migrate file.ts",
      );
  }
}
try {
  await main();
} catch (error) {
  process.stderr.write(
    (error as NodeJS.ErrnoException).code === "EEXIST"
      ? "File already exists\n"
      : "Check command arguments, file access and policy syntax\n",
  );
  process.exitCode = 1;
}
