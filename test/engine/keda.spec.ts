import { expect, it } from "vite-plus/test";
import { shieldScaledObject } from "../../src/index.js";
it("scope backlog and saturation to a workload", async () => {
  const spec = shieldScaledObject("api", "demo", "http://prom:9090", 10, 8).spec;
  expect(spec.triggers.map((t) => t.metadata.threshold)).toEqual(["10", "0.8"]);
  expect(spec.triggers[0].metadata.query).toContain('namespace="demo"');
  expect(() => shieldScaledObject('bad"', "demo", "http://prom", 1, 1)).toThrow("workload");
});
