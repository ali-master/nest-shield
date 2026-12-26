import { createRequire } from "node:module";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { validatePolicy } from "../engine/policies.js";
export function shieldDoctor(root: string, policy: unknown) {
  const load = createRequire(resolve(root, "package.json"));
  const issues: string[] = [];
  const versions = new Map<string, number>();
  for (const name of [
    "@nestjs/core",
    "@nestjs/common",
    "@nestjs/event-emitter",
    "@nestjs/schedule",
    "@nestjs/swagger",
    "@nestjs/websockets",
    "@nestjs/platform-socket.io",
    "reflect-metadata",
    "rxjs",
    "@usex/nest-shield",
  ]) {
    try {
      load.resolve(name);
      if (name === "@nestjs/core" || name === "@nestjs/common") {
        const version = JSON.parse(
          readFileSync(load.resolve(`${name}/package.json`), "utf8"),
        ).version;
        const major = Number(version.split(".")[0]);
        versions.set(name, major);
        if (![10, 11, 12].includes(major)) issues.push(`Unsupported major for ${name}`);
      }
    } catch {
      issues.push(`Cannot resolve ${name}`);
    }
  }
  if (new Set(versions.values()).size > 1) issues.push("Align Nest core and common majors");
  try {
    validatePolicy(policy);
  } catch {
    issues.push("Invalid quota policy. Check rule ids, dimensions, limits, periods and conflicts.");
  }
  return { ok: issues.length === 0, issues };
}
