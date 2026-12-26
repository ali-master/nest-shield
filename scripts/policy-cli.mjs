#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { policyTypes, policyTests, importProtection } from "./index.js";
const [action, file, limit, period] = process.argv.slice(2);
if (!file || !["types", "tests", "openapi"].includes(action))
  throw new Error("Usage: shield-policy <types|tests|openapi> file.json [limit periodMs]");
const input = JSON.parse(readFileSync(file, "utf8"));
const result =
  action === "openapi"
    ? JSON.stringify(
        Object.fromEntries(importProtection(input, Number(limit), Number(period))),
        null,
        2,
      )
    : action === "tests"
      ? policyTests(input)
      : policyTypes(input);
process.stdout.write(`${result  }\n`);
