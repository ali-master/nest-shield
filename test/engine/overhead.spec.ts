import { expect, it } from "vite-plus/test";
import { profileStage } from "../../src/index.js";
it("cover overhead behavior", async () => {
  const rows: import("../../src/index.js").StageCost[] = [];
  await expect(
    profileStage("a", rows, async () => {
      throw new Error("failure");
    }),
  ).rejects.toThrow("failure");
  expect(rows[0].ms).toBeGreaterThanOrEqual(0);
  expect(rows[0].cpuMicros).toBeGreaterThanOrEqual(0);
});
