import { expect, it } from "vite-plus/test";
import { shieldResource } from "../../src/index.js";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
it("matches chart CRD", () => {
  const crd = parse(readFileSync("deploy/chart/crds/policies.yaml", "utf8"));
  const r = parse(readFileSync("deploy/example.yaml", "utf8"));
  expect(shieldResource("orders", r.spec)).toEqual(r);
  expect(r.kind).toBe(crd.spec.names.kind);
  expect(() => shieldResource("BAD", r.spec)).toThrow("name");
});
