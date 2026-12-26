import { expect, it } from "vite-plus/test";
import { flaggedStage } from "../../src/index.js";
it("cover open feature behavior", async () => {
  const stage = flaggedStage(
    { getBooleanValue: async () => false },
    "flag",
    () => "u",
    async () => 1,
  );
  expect(await stage({}, async () => 2)).toBe(2);
  expect(
    await flaggedStage(
      {
        getBooleanValue: async () => {
          throw new Error("offline");
        },
      },
      "flag",
      () => "u",
      async () => 1,
    )({}, async () => 2),
  ).toBe(1);
});
