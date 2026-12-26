import { expect, it } from "vite-plus/test";
import { diffPolicy } from "../../src/index.js";
it("identify changed removed and added rules", async () => {
  const rule = (id: string, limit = 1) => ({
    id,
    limit,
    period: 1000,
    by: [id === "a" ? "tenant" : "user"],
  });
  const a = { rules: [rule("a"), rule("b")] };
  expect(diffPolicy(a, { rules: [...a.rules].reverse() })).toEqual([]);
  expect(diffPolicy(a, { rules: [rule("a", 2), rule("c")] }).map((d) => d.kind)).toEqual([
    "changed",
    "removed",
    "added",
  ]);
});
