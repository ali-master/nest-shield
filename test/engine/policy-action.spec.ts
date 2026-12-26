import { expect, it } from "vite-plus/test";
import { compareTraffic } from "../../src/index.js";
import { ZodError } from "zod";
import { parse } from "yaml";
import { readFileSync } from "node:fs";
it("uses independent counters", () => {
  const doc = (limit: number) => ({ rules: [{ id: "a", by: ["user"], period: 100, limit }] });
  const requests = Array.from({ length: 3 }, () => ({ subject: { user: "a" } }));
  expect(compareTraffic(doc(2), doc(1), requests)).toEqual({
    total: 3,
    changed: 1,
    newDenials: 1,
    currentAllowed: 2,
    candidateAllowed: 1,
  });
  expect(() => compareTraffic(doc(1), doc(2), [])).toThrow(ZodError);
  expect(parse(readFileSync("actions/check-policy/action.yml", "utf8")).runs.using).toBe(
    "composite",
  );
});
