import { readFileSync, appendFileSync, realpathSync, statSync } from "node:fs";
import { sep } from "node:path";
import { compareTraffic } from "@usex/nest-shield/standalone";
function read(file) {
  const path = realpathSync(file);
  const info = statSync(path);
  if (!path.startsWith(realpathSync(".") + sep) || !info.isFile() || info.size > 1048576)
    throw Error("Invalid input");
  return JSON.parse(readFileSync(path, "utf8"));
}
try {
  const result = compareTraffic(
    read(process.env.BEFORE),
    read(process.env.AFTER),
    read(process.env.TRAFFIC),
  );
  const summary = JSON.stringify(result);
  process.stdout.write(`${summary}\n`);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Policy simulation\n\n${summary}\n`);
  if (result.newDenials && process.env.FAIL_ON_DENIAL !== "false") process.exitCode = 1;
} catch {
  console.error("Policy validation or simulation failed");
  process.exitCode = 2;
}
