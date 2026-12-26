import { expect, it } from "vite-plus/test";
import { retainRecords } from "../../src/index.js";
it("cover retention behavior", async () => {
  expect(retainRecords([{ at: 0 }, { at: 5 }, { at: 9 }], 5, 10, () => 0, 10)).toEqual({
    kept: [{ at: 9 }],
    anonymous: [0],
    deleted: [{ at: 0 }],
  });
  expect(() => retainRecords([], 10, 5, () => 0)).toThrow("retention");
});
