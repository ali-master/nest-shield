import { expect, it } from "vite-plus/test";
import { findDecisions } from "../../src/index.js";
it("cover decision search behavior", async () => {
  const a = { id: "x", at: 1, service: "a", policy: "v", allowed: false };
  expect(
    await findDecisions(
      [async () => [a], async () => [{ ...a, service: "b", at: 2 }]],
      { allowed: false },
      1,
    ),
  ).toEqual([{ ...a, service: "b", at: 2 }]);
  expect(await findDecisions([async () => [a]], { allowed: true })).toEqual([]);
});
