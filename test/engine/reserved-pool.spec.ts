import { expect, it } from "vite-plus/test";
import { ReservedSlots } from "../../src/index.js";
it("cover reserved pool behavior", async () => {
  const s = new ReservedSlots(2, 1);
  await s.run(false, async () => {
    await expect(s.run(false, async () => 0)).rejects.toThrow("slots");
    expect(await s.run(true, async () => 1)).toBe(1);
  });
  expect(await s.run(false, async () => 2)).toBe(2);
});
