import { it, expect } from "vite-plus/test";
import { geoPolicy } from "../../src/index.js";
it("matches combined constraints in order with explicit fallback", () => {
  const p = (limit: number) => ({
    rules: [{ id: "calls", period: 1000, by: ["user"] as const, limit }],
  });
  const choose = geoPolicy(p(1), [
    { match: { country: "de", region: "BE", asn: 64512 }, policy: p(5) },
    { match: { country: "DE" }, policy: p(2) },
  ]);
  expect(choose({ country: "DE", region: "be", asn: 64512 })).toEqual(p(5));
  expect(choose({ country: "de", region: "be" })).toEqual(p(2));
  expect(choose({})).toEqual(p(1));
  expect(() => choose({ asn: -1 })).toThrow("ASN");
  expect(() => geoPolicy(p(1), [{ match: {}, policy: p(1) }])).toThrow("condition");
});
